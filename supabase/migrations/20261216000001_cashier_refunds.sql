-- =====================================================================
-- Cashiers may refund (run AFTER 20261215000001_refunds.sql)
--
-- The owner can refund any sale; a cashier can refund today's sales only
-- (the same sales a cashier is allowed to see). Everything else about a
-- refund stays the same: amount worked out by the database, never more
-- than was bought, counted in the open shift, drinks back into stock.
-- =====================================================================

begin;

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

revoke execute on function public.refund_sale(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.refund_sale(uuid, uuid, jsonb, text, text) to authenticated;

commit;

select 'Cashier refunds ready' as result;
