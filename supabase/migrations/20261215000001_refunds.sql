-- =====================================================================
-- Refunds (run AFTER 20261214000001_shifts.sql)
--
-- The owner (any sale) or a cashier (today's sales only) can refund a whole
-- sale or only some drinks in it, and choose to give the money back in cash
-- or by QR. Void (owner only) cancels a whole sale entered by mistake.
-- A sale that has a refund can no longer be voided, and a voided sale
-- cannot be refunded.
--
-- * The refund amount is calculated by the database from the original
--   sale (including its discount), never sent by the device.
-- * A drink can never be refunded more times than it was bought.
-- * Refunded drinks go back into stock (real sales only).
-- * A refund belongs to the shift open at the time; cash refunds lower the
--   expected cash in the drawer on the close-shift report.
-- =====================================================================

begin;

create sequence if not exists public.refund_seq;
create sequence if not exists public.sample_refund_seq;

alter table public.transactions add column if not exists refunded_total integer not null default 0 check (refunded_total >= 0);
alter table public.transaction_items add column if not exists refunded_qty integer not null default 0 check (refunded_qty >= 0);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  refund_no text not null unique,
  -- Generated on the device; the same value twice = the same refund
  client_ref uuid not null unique,
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  receipt_no text not null,
  shift_id uuid references public.shifts (id) on delete set null,
  is_sample boolean not null default false,
  method text not null check (method in ('cash', 'qr')),
  amount integer not null check (amount >= 0),
  reason text check (reason is null or length(reason) <= 200),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text not null default ''
);
create index if not exists refunds_tx_idx on public.refunds (transaction_id);
create index if not exists refunds_shift_idx on public.refunds (shift_id);

create table if not exists public.refund_items (
  id uuid primary key default gen_random_uuid(),
  refund_id uuid not null references public.refunds (id) on delete cascade,
  transaction_item_id uuid references public.transaction_items (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  name text not null,
  quantity integer not null check (quantity > 0),
  amount integer not null check (amount >= 0)
);
create index if not exists refund_items_refund_idx on public.refund_items (refund_id);

alter table public.refunds enable row level security;
alter table public.refund_items enable row level security;

-- Visible to whoever can see the sale. Written only through refund_sale().
drop policy if exists "refunds: follow transaction" on public.refunds;
create policy "refunds: follow transaction" on public.refunds
  for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));
drop policy if exists "refund items: follow refund" on public.refund_items;
create policy "refund items: follow refund" on public.refund_items
  for select to authenticated
  using (exists (select 1 from public.refunds r where r.id = refund_id));

grant select on public.refunds, public.refund_items to authenticated;
revoke insert, update, delete on public.refunds, public.refund_items from anon, authenticated;

-- Stock history gets a "refund" type
alter table public.stock_movements drop constraint if exists stock_movements_type_check;
alter table public.stock_movements add constraint stock_movements_type_check
  check (type in ('restock', 'sale', 'adjustment', 'wastage', 'void', 'refund'));

-- ---------------------------------------------------------------------
-- refund_sale — owner: any sale; cashier: today's sales
-- p_items: [{"item_id": "<transaction_items.id>", "quantity": 1}, ...]
-- ---------------------------------------------------------------------
create or replace function public.refund_sale(
  p_client_ref uuid,
  p_transaction_id uuid,
  p_items jsonb,
  p_method text,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_existing uuid;
  v_tx public.transactions;
  v_shift_id uuid;
  v_item jsonb;
  v_line public.transaction_items;
  v_qty integer;
  v_gross integer := 0;
  v_amount integer;
  v_all_back boolean;
  v_refund_id uuid;
  v_refund_no text;
  v_expected integer;
  v_lines jsonb := '[]'::jsonb;
  v_l jsonb;
  v_track boolean;
  v_n integer := 0;
  v_given integer := 0;
  v_part integer;
begin
  select * into v_profile from public.profiles where id = auth.uid() and active;
  if v_profile.id is null then
    raise exception 'Not allowed: please sign in with an active account.' using errcode = '42501';
  end if;

  -- Idempotency: the same refund submitted twice returns the first one
  select id into v_existing from public.refunds where client_ref = p_client_ref;
  if v_existing is not null then
    return v_existing;
  end if;

  if p_method not in ('cash', 'qr') then
    raise exception 'Choose cash or QR for the refund.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Choose at least one drink to refund.' using errcode = 'P0001';
  end if;
  if (select count(distinct x ->> 'item_id') from jsonb_array_elements(p_items) x) <> jsonb_array_length(p_items) then
    raise exception 'Each drink may appear only once in a refund.' using errcode = 'P0001';
  end if;

  -- Lock the sale so two refunds at the same moment cannot both pass the checks
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if v_tx.id is null then
    raise exception 'Sale not found.' using errcode = 'P0001';
  end if;
  if v_tx.status = 'voided' then
    raise exception 'This sale was voided, so it cannot be refunded.' using errcode = 'P0001';
  end if;
  -- A cashier can refund only today's sales (the same sales a cashier can see)
  if v_profile.role <> 'owner' and v_tx.created_at < public.business_today_start() then
    raise exception 'Cashiers can refund only today''s sales. Ask the owner to refund older sales.' using errcode = '42501';
  end if;

  select id into v_shift_id from public.shifts where status = 'open' and is_sample = v_tx.is_sample;
  if v_shift_id is null then
    raise exception 'No shift is open. Open a shift first, so the refund is counted in it.' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    select * into v_line from public.transaction_items
      where id = (v_item ->> 'item_id')::uuid and transaction_id = v_tx.id for update;
    if v_line.id is null then
      raise exception 'A drink in this refund is not part of the sale.' using errcode = 'P0001';
    end if;
    if v_qty is null or v_qty < 1 or v_qty > v_line.quantity - v_line.refunded_qty then
      raise exception 'Only % × % can still be refunded.', v_line.quantity - v_line.refunded_qty, v_line.name using errcode = 'P0001';
    end if;
    v_gross := v_gross + v_line.unit_price * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'item_id', v_line.id, 'product_id', v_line.product_id, 'name', v_line.name,
      'quantity', v_qty, 'gross', v_line.unit_price * v_qty
    );
  end loop;

  -- Is everything that was bought now being returned?
  select coalesce(bool_and(i.quantity - i.refunded_qty = coalesce((
           select (x ->> 'quantity')::integer from jsonb_array_elements(p_items) x where (x ->> 'item_id')::uuid = i.id
         ), 0)), false)
  into v_all_back
  from public.transaction_items i where i.transaction_id = v_tx.id;

  -- The customer gets back what they paid for these drinks: the order's
  -- discount is shared out in proportion. The last refund returns exactly
  -- what is left, so rounding never gives back more than was paid.
  if v_all_back then
    v_amount := v_tx.total - v_tx.refunded_total;
  elsif v_tx.subtotal > 0 then
    v_amount := least(round(v_gross::numeric * v_tx.total / v_tx.subtotal)::integer, v_tx.total - v_tx.refunded_total);
  else
    v_amount := 0;
  end if;

  if p_method = 'cash' then
    v_expected := (public.shift_summary(v_shift_id) -> 'cash' ->> 'expected')::integer;
    if v_amount > v_expected then
      raise exception 'Not enough cash in the drawer for this refund (RM% expected). Refund by QR instead.',
        to_char(v_expected / 100.0, 'FM999999990.00') using errcode = 'P0001';
    end if;
  end if;

  v_refund_no := case
    when v_tx.is_sample then 'TEST-RF-' || lpad(nextval('public.sample_refund_seq')::text, 6, '0')
    else 'RF-' || lpad(nextval('public.refund_seq')::text, 6, '0')
  end;

  insert into public.refunds (refund_no, client_ref, transaction_id, receipt_no, shift_id, is_sample, method, amount, reason, created_by, created_by_name)
  values (v_refund_no, p_client_ref, v_tx.id, v_tx.receipt_no, v_shift_id, v_tx.is_sample, p_method, v_amount,
          nullif(left(trim(coalesce(p_reason, '')), 200), ''), v_profile.id, v_profile.full_name)
  returning id into v_refund_id;

  for v_l in select * from jsonb_array_elements(v_lines) loop
    -- Each drink's share of the refund; the last one takes what is left, so
    -- the lines always add up exactly to the refund amount
    v_n := v_n + 1;
    if v_n = jsonb_array_length(v_lines) then
      v_part := v_amount - v_given;
    else
      v_part := least(
        case when v_gross > 0 then round((v_l ->> 'gross')::numeric * v_amount / v_gross)::integer else 0 end,
        v_amount - v_given
      );
    end if;
    v_given := v_given + v_part;
    insert into public.refund_items (refund_id, transaction_item_id, product_id, name, quantity, amount)
    values (v_refund_id, (v_l ->> 'item_id')::uuid, (v_l ->> 'product_id')::uuid, v_l ->> 'name', (v_l ->> 'quantity')::integer, v_part);
    update public.transaction_items set refunded_qty = refunded_qty + (v_l ->> 'quantity')::integer
    where id = (v_l ->> 'item_id')::uuid;

    -- Put refunded drinks back into stock (real sales whose stock was deducted)
    if not v_tx.is_sample and (v_l ->> 'product_id') is not null then
      select track_stock into v_track from public.products where id = (v_l ->> 'product_id')::uuid for update;
      if v_track and exists (
        select 1 from public.stock_movements m
        where m.transaction_id = v_tx.id and m.type = 'sale' and m.product_id = (v_l ->> 'product_id')::uuid
      ) then
        update public.products set stock = stock + (v_l ->> 'quantity')::integer where id = (v_l ->> 'product_id')::uuid;
        insert into public.stock_movements (product_id, type, quantity, balance_after, note, transaction_id, created_by, created_by_name)
        select id, 'refund', (v_l ->> 'quantity')::integer, stock, v_refund_no || ' for ' || v_tx.receipt_no, v_tx.id, v_profile.id, v_profile.full_name
        from public.products where id = (v_l ->> 'product_id')::uuid;
      end if;
    end if;
  end loop;

  update public.transactions set refunded_total = refunded_total + v_amount where id = v_tx.id;
  return v_refund_id;
end;
$$;

-- Void: not allowed once part of the sale has been refunded (otherwise the
-- money and stock would be returned twice)
create or replace function public.void_sale(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.transactions;
  v_name text;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can void a sale.' using errcode = '42501';
  end if;
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if v_tx.id is null then raise exception 'Sale not found.' using errcode = 'P0001'; end if;
  if v_tx.status = 'voided' then return; end if;
  if exists (select 1 from public.refunds where transaction_id = v_tx.id) then
    raise exception 'Part of this sale was already refunded, so it cannot be voided. Refund the remaining drinks instead.' using errcode = 'P0001';
  end if;
  select full_name into v_name from public.profiles where id = auth.uid();

  update public.transactions set status = 'voided', voided_at = now(), voided_by = auth.uid() where id = v_tx.id;

  if not v_tx.is_sample then
    -- Put back the stock that this sale deducted
    with returned as (
      update public.products p set stock = p.stock - m.quantity
      from public.stock_movements m
      where m.transaction_id = v_tx.id and m.type = 'sale' and m.product_id = p.id
      returning p.id, p.stock, -m.quantity as qty
    )
    insert into public.stock_movements (product_id, type, quantity, balance_after, note, transaction_id, created_by, created_by_name)
    select id, 'void', qty, stock, 'Voided ' || v_tx.receipt_no, v_tx.id, auth.uid(), coalesce(v_name, '') from returned;
  end if;
end;
$$;

-- Close-shift report now includes refunds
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
    'voided_total', coalesce(sum(total) filter (where status = 'voided'), 0),
    'late_uploads', count(*) filter (where v_shift.closed_at is not null and recorded_at > v_shift.closed_at),
    'first_sale_at', min(created_at),
    'last_sale_at', max(created_at)
  ) into v_sales
  from public.transactions where shift_id = v_shift.id;

  select coalesce(jsonb_agg(jsonb_build_object('method', m.code, 'label', m.label, 'orders', coalesce(t.orders, 0), 'total', coalesce(t.total, 0)) order by m.sort_order), '[]'::jsonb)
  into v_methods
  from public.payment_methods m
  left join (
    select payment_method, count(*) as orders, sum(total) as total
    from public.transactions where shift_id = v_shift.id and status = 'completed'
    group by payment_method
  ) t on t.payment_method = m.code
  where m.active or t.orders > 0;

  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'quantity', qty, 'total', total) order by qty desc, name), '[]'::jsonb)
  into v_items
  from (
    select i.name, sum(i.quantity)::integer as qty, sum(i.line_total)::integer as total
    from public.transaction_items i
    join public.transactions t on t.id = i.transaction_id
    where t.shift_id = v_shift.id and t.status = 'completed'
    group by i.name
  ) x;

  select coalesce(sum(total), 0) into v_cash
  from public.transactions where shift_id = v_shift.id and status = 'completed' and payment_method = 'cash';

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

revoke execute on function public.refund_sale(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.refund_sale(uuid, uuid, jsonb, text, text) to authenticated;

-- Live updates: the history and dashboard see refunds straight away
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'refunds'
  ) then
    alter publication supabase_realtime add table public.refunds;
  end if;
end;
$$;

commit;

select 'Refunds ready' as result;
