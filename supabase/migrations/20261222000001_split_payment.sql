-- =====================================================================
-- Split payment: part cash, part QR in one sale
-- Run once in the Supabase SQL Editor (after the refunds file).
--
-- * New payment method "split". qr_amount holds the QR part; the rest of
--   the total is the cash part. cash_received / change_due are for the
--   cash part only.
-- * The close-shift report counts the cash part in the cash drawer and
--   the QR part under QR Pay.
-- * The Card payment method is turned off.
-- * Existing sales are not changed. Safe to run more than once.
-- =====================================================================

alter table public.payment_methods drop constraint if exists payment_methods_code_check;
alter table public.payment_methods add constraint payment_methods_code_check check (code in ('cash', 'qr', 'card', 'split'));
insert into public.payment_methods (code, label, sort_order) values ('split', 'Split', 4)
on conflict (code) do nothing;

-- Card is not used: turn it off (old card sales, if any, keep their method)
update public.payment_methods set active = false where code = 'card';

alter table public.transactions add column if not exists qr_amount integer;
alter table public.transactions drop constraint if exists transactions_qr_amount_check;
alter table public.transactions add constraint transactions_qr_amount_check check (
  (payment_method = 'split' and qr_amount between 1 and total)
  or (payment_method <> 'split' and qr_amount is null)
);

-- ---------------------------------------------------------------------
-- complete_sale — adds p_qr_amount (older apps still work: it defaults to null)
-- ---------------------------------------------------------------------
drop function if exists public.complete_sale(uuid, jsonb, text, text, integer, integer, boolean, boolean, timestamptz);

create or replace function public.complete_sale(
  p_client_ref uuid,
  p_items jsonb,
  p_payment_method text,
  p_discount_type text default null,
  p_discount_value integer default 0,
  p_cash_received integer default null,
  p_is_sample boolean default false,
  p_offline boolean default false,
  p_created_at timestamptz default null,
  p_qr_amount integer default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_existing uuid;
  v_tx_id uuid;
  v_item jsonb;
  v_product public.products;
  v_qty integer;
  v_subtotal integer := 0;
  v_discount integer := 0;
  v_total integer;
  v_prefix text;
  v_receipt text;
  v_created timestamptz;
  v_shift_id uuid;
  v_lines jsonb := '[]'::jsonb;
  v_line jsonb;
  v_qr integer;
  v_cash_part integer;
begin
  select * into v_profile from public.profiles where id = auth.uid() and active;
  if v_profile.id is null then
    raise exception 'Not allowed: please sign in with an active account.' using errcode = '42501';
  end if;

  -- Idempotency: the same checkout submitted twice returns the first sale
  select id into v_existing from public.transactions where client_ref = p_client_ref;
  if v_existing is not null then
    return v_existing;
  end if;

  -- Offline sales keep the time they really happened (never in the future)
  v_created := case when p_offline and p_created_at is not null then least(p_created_at, now()) else now() end;

  if p_offline then
    -- The shift that was open when the sale was made (if any). The money is
    -- already taken, so an offline sale is never refused for lack of a shift.
    select id into v_shift_id from public.shifts
    where is_sample = p_is_sample and opened_at <= v_created and (closed_at is null or closed_at > v_created)
    order by opened_at desc limit 1;
  else
    select id into v_shift_id from public.shifts where is_sample = p_is_sample and status = 'open';
    if v_shift_id is null then
      raise exception 'No shift is open. Tap “Open shift” before selling.' using errcode = 'P0001';
    end if;
  end if;

  if p_payment_method not in (select code from public.payment_methods where active) then
    raise exception 'Unknown payment method.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'The order is empty.' using errcode = 'P0001';
  end if;
  if (select count(distinct x ->> 'product_id') from jsonb_array_elements(p_items) x) <> jsonb_array_length(p_items) then
    raise exception 'Each product may appear only once per order.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 100 then
    raise exception 'Too many lines in one order.' using errcode = 'P0001';
  end if;

  -- Price every line from the database (lock rows so stock stays correct)
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 999 then
      raise exception 'Invalid quantity.' using errcode = 'P0001';
    end if;
    select * into v_product from public.products where id = (v_item ->> 'product_id')::uuid for update;
    if v_product.id is null then
      raise exception 'A product in this order no longer exists.' using errcode = 'P0001';
    end if;
    if (not v_product.active or v_product.archived) and not p_offline then
      raise exception '% is not available for sale.', v_product.name using errcode = 'P0001';
    end if;
    if v_product.track_stock and not p_is_sample and not p_offline and v_product.stock < v_qty then
      raise exception 'Only % × % left in stock.', greatest(v_product.stock, 0), v_product.name using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + v_product.price * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id, 'name', v_product.name, 'unit_price', v_product.price,
      'quantity', v_qty, 'line_total', v_product.price * v_qty, 'track_stock', v_product.track_stock
    );
  end loop;

  if p_discount_type = 'percent' then
    v_discount := round(v_subtotal * least(greatest(coalesce(p_discount_value, 0), 0), 100) / 100.0);
  elsif p_discount_type = 'amount' then
    v_discount := least(greatest(coalesce(p_discount_value, 0), 0), v_subtotal);
  end if;
  v_total := v_subtotal - v_discount;

  if p_payment_method = 'cash' then
    if p_cash_received is null or p_cash_received < v_total then
      raise exception 'Cash received is less than the total.' using errcode = 'P0001';
    end if;
  elsif p_payment_method = 'split' then
    -- Part cash, part QR. The QR part is what the customer transferred.
    if p_qr_amount is null or p_qr_amount < 1 then
      raise exception 'Enter the QR part of the payment.' using errcode = 'P0001';
    end if;
    if p_offline then
      -- Already paid: never refuse an offline sale if prices changed meanwhile
      v_qr := least(p_qr_amount, v_total);
    elsif p_qr_amount >= v_total then
      raise exception 'The QR part must be less than the total. Choose QR Pay for the full amount.' using errcode = 'P0001';
    else
      v_qr := p_qr_amount;
    end if;
    v_cash_part := v_total - v_qr;
    if not p_offline and (p_cash_received is null or p_cash_received < v_cash_part) then
      raise exception 'Cash received is less than the cash part.' using errcode = 'P0001';
    end if;
  end if;

  select receipt_prefix into v_prefix from public.business_settings where id = 1;
  v_receipt := case
    when p_is_sample then 'TEST-' || coalesce(v_prefix, 'INV') || '-' || lpad(nextval('public.sample_receipt_seq')::text, 6, '0')
    else coalesce(v_prefix, 'INV') || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0')
  end;

  insert into public.transactions (
    receipt_no, client_ref, created_at, subtotal, discount, total, payment_method, qr_amount,
    cash_received, change_due, cashier_id, cashier_name, is_sample, synced_late, shift_id
  ) values (
    v_receipt, p_client_ref, v_created, v_subtotal, v_discount, v_total, p_payment_method, v_qr,
    case when p_payment_method = 'cash' then p_cash_received
         when p_payment_method = 'split' then greatest(coalesce(p_cash_received, v_cash_part), v_cash_part) end,
    case when p_payment_method = 'cash' then p_cash_received - v_total
         when p_payment_method = 'split' then greatest(coalesce(p_cash_received, v_cash_part), v_cash_part) - v_cash_part end,
    v_profile.id, v_profile.full_name, p_is_sample, p_offline, v_shift_id
  ) returning id into v_tx_id;

  for v_line in select * from jsonb_array_elements(v_lines) loop
    insert into public.transaction_items (transaction_id, product_id, name, unit_price, quantity, line_total)
    values (
      v_tx_id, (v_line ->> 'product_id')::uuid, v_line ->> 'name', (v_line ->> 'unit_price')::integer,
      (v_line ->> 'quantity')::integer, (v_line ->> 'line_total')::integer
    );
    -- Real sales deduct stock. Sample/training sales never touch real stock.
    if (v_line ->> 'track_stock')::boolean and not p_is_sample then
      update public.products set stock = stock - (v_line ->> 'quantity')::integer
      where id = (v_line ->> 'product_id')::uuid;
      insert into public.stock_movements (product_id, type, quantity, balance_after, note, transaction_id, created_by, created_by_name)
      select id, 'sale', -(v_line ->> 'quantity')::integer, stock, v_receipt, v_tx_id, v_profile.id, v_profile.full_name
      from public.products where id = (v_line ->> 'product_id')::uuid;
    end if;
  end loop;

  return v_tx_id;
end;
$$;

revoke execute on function public.complete_sale(uuid, jsonb, text, text, integer, integer, boolean, boolean, timestamptz, integer) from public, anon;
grant execute on function public.complete_sale(uuid, jsonb, text, text, integer, integer, boolean, boolean, timestamptz, integer) to authenticated;

-- ---------------------------------------------------------------------
-- shift_summary — split sales: cash part in the drawer, QR part under QR Pay
-- ---------------------------------------------------------------------
create or replace function public.shift_summary(p_shift_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shift public.shifts;
  v_sales jsonb;
  v_methods jsonb;
  v_items jsonb;
  v_cash integer;
  v_in integer;
  v_out integer;
  v_moves jsonb;
  v_refunds jsonb;
  v_refund_list jsonb;
  v_cash_refunds integer;
begin
  if not public.is_staff() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select * into v_shift from public.shifts where id = p_shift_id;
  if v_shift.id is null then
    raise exception 'Shift not found.' using errcode = 'P0001';
  end if;
  -- Same visibility as the shifts table
  if not public.is_owner() and v_shift.status <> 'open' and v_shift.opened_at < now() - interval '2 days' then
    raise exception 'Only the owner can view older shifts.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'orders', count(*) filter (where status = 'completed'),
    'gross', coalesce(sum(subtotal) filter (where status = 'completed'), 0),
    'discount', coalesce(sum(discount) filter (where status = 'completed'), 0),
    'net', coalesce(sum(total) filter (where status = 'completed'), 0),
    'voided_orders', count(*) filter (where status = 'voided'),
    'split_orders', count(*) filter (where status = 'completed' and payment_method = 'split'),
    'voided_total', coalesce(sum(total) filter (where status = 'voided'), 0),
    'late_uploads', count(*) filter (where v_shift.closed_at is not null and recorded_at > v_shift.closed_at),
    'first_sale_at', min(created_at),
    'last_sale_at', max(created_at)
  ) into v_sales
  from public.transactions where shift_id = v_shift.id;

  -- A split sale counts its cash part under Cash and its QR part under QR Pay
  select coalesce(jsonb_agg(jsonb_build_object('method', m.code, 'label', m.label, 'orders', coalesce(t.orders, 0), 'total', coalesce(t.total, 0)) order by m.sort_order), '[]'::jsonb)
  into v_methods
  from public.payment_methods m
  left join (
    select method, count(*) as orders, sum(amount) as total
    from (
      select case when payment_method = 'split' then 'cash' else payment_method end as method,
             case when payment_method = 'split' then total - qr_amount else total end as amount
      from public.transactions where shift_id = v_shift.id and status = 'completed'
      union all
      select 'qr', qr_amount
      from public.transactions where shift_id = v_shift.id and status = 'completed' and payment_method = 'split'
    ) parts
    where amount > 0
    group by method
  ) t on t.method = m.code
  where m.code <> 'split' and (m.active or t.orders > 0);

  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'quantity', qty, 'total', total) order by qty desc, name), '[]'::jsonb)
  into v_items
  from (
    select i.name, sum(i.quantity)::integer as qty, sum(i.line_total)::integer as total
    from public.transaction_items i
    join public.transactions t on t.id = i.transaction_id
    where t.shift_id = v_shift.id and t.status = 'completed'
    group by i.name
  ) x;

  select coalesce(sum(case when payment_method = 'split' then total - qr_amount else total end), 0) into v_cash
  from public.transactions where shift_id = v_shift.id and status = 'completed' and payment_method in ('cash', 'split');

  select
    coalesce(sum(amount) filter (where type = 'pay_in'), 0),
    coalesce(sum(amount) filter (where type = 'pay_out'), 0),
    coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'type', type, 'amount', amount, 'comment', comment,
      'created_at', created_at, 'created_by_name', created_by_name
    ) order by created_at), '[]'::jsonb)
  into v_in, v_out, v_moves
  from public.cash_movements where shift_id = v_shift.id;

  -- Refunds made during this shift (they may be for sales from earlier shifts)
  select
    jsonb_build_object(
      'count', count(*),
      'total', coalesce(sum(amount), 0),
      'cash', coalesce(sum(amount) filter (where method = 'cash'), 0),
      'qr', coalesce(sum(amount) filter (where method = 'qr'), 0)
    ),
    coalesce(jsonb_agg(jsonb_build_object(
      'refund_no', refund_no, 'receipt_no', receipt_no, 'method', method, 'amount', amount,
      'reason', reason, 'created_at', created_at, 'created_by_name', created_by_name
    ) order by created_at), '[]'::jsonb),
    coalesce(sum(amount) filter (where method = 'cash'), 0)
  into v_refunds, v_refund_list, v_cash_refunds
  from public.refunds where shift_id = v_shift.id;

  return jsonb_build_object(
    'shift', to_jsonb(v_shift),
    'refunds', v_refunds || jsonb_build_object('list', v_refund_list),
    'sales', v_sales || jsonb_build_object('items_sold', coalesce((select sum((x ->> 'quantity')::integer) from jsonb_array_elements(v_items) x), 0)),
    'payments', v_methods,
    'items', v_items,
    'cash', jsonb_build_object(
      'opening', v_shift.opening_cash,
      'cash_sales', v_cash,
      'pay_in', v_in,
      'pay_out', v_out,
      'cash_refunds', v_cash_refunds,
      'expected', v_shift.opening_cash + v_cash - v_cash_refunds + v_in - v_out,
      'counted', v_shift.counted_cash,
      'difference', case when v_shift.counted_cash is null then null else v_shift.counted_cash - (v_shift.opening_cash + v_cash - v_cash_refunds + v_in - v_out) end
    ),
    'movements', v_moves
  );
end;
$$;
