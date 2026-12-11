-- =====================================================================
-- Shifts: Open Shift / Close Shift
--
-- The cashier opens a shift when the stall opens, entering the cash
-- already in the drawer (opening cash). Every sale is attached to the open
-- shift. At closing time the cashier counts the cash, closes the shift and
-- prints the close-shift report (sales, payments, expected vs counted cash).
-- During the shift, cash put into the drawer (pay in) or taken out of it
-- (pay out, e.g. paying the ice supplier) is recorded too, so the expected
-- cash on the report stays correct.
--
-- * Only one shift can be open at a time (one for real sales, one for
--   training mode).
-- * Online sales need an open shift. Sales made while offline are attached
--   later to the shift that was open at the time they were made.
-- * The report is always calculated by the database from the saved sales,
--   never from numbers sent by the device.
-- =====================================================================

begin;

create sequence if not exists public.shift_seq;
create sequence if not exists public.sample_shift_seq;

create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  shift_no integer not null,
  is_sample boolean not null default false,
  status text not null default 'open' check (status in ('open', 'closed')),
  opened_at timestamptz not null default now(),
  opened_by uuid references public.profiles (id) on delete set null,
  opened_by_name text not null default '',
  opening_cash integer not null check (opening_cash between 0 and 10000000),
  closed_at timestamptz,
  closed_by uuid references public.profiles (id) on delete set null,
  closed_by_name text,
  counted_cash integer check (counted_cash is null or counted_cash between 0 and 100000000),
  note text check (note is null or length(note) <= 300),
  check ((status = 'open') = (closed_at is null))
);
-- Only one open shift at a time (per mode)
create unique index if not exists shifts_one_open on public.shifts (is_sample) where status = 'open';
create index if not exists shifts_opened_idx on public.shifts (is_sample, opened_at desc);

-- Sales belong to a shift. recorded_at = when the sale reached the server
-- (differs from created_at for sales uploaded after being made offline).
alter table public.transactions add column if not exists shift_id uuid references public.shifts (id) on delete set null;
alter table public.transactions add column if not exists recorded_at timestamptz not null default now();
create index if not exists transactions_shift_idx on public.transactions (shift_id);

-- Cash management: pay in / pay out during a shift
create table if not exists public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts (id) on delete cascade,
  -- Generated on the device; the same value twice = the same entry
  client_ref uuid not null unique,
  type text not null check (type in ('pay_in', 'pay_out')),
  amount integer not null check (amount between 1 and 10000000),
  comment text check (comment is null or length(comment) <= 120),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text not null default ''
);
create index if not exists cash_movements_shift_idx on public.cash_movements (shift_id, created_at);
alter table public.cash_movements enable row level security;

alter table public.shifts enable row level security;

-- Owner sees every shift; a cashier sees the open shift and recent ones.
-- Nobody writes directly — only through open_shift() and close_shift().
drop policy if exists "shifts: owner or recent" on public.shifts;
create policy "shifts: owner or recent" on public.shifts
  for select to authenticated
  using (public.is_owner() or (public.is_staff() and (status = 'open' or opened_at >= now() - interval '2 days')));

grant select on public.shifts to authenticated;

-- Pay in / pay out: visible with their shift; written only through add_cash_movement()
drop policy if exists "cash movements: follow shift" on public.cash_movements;
create policy "cash movements: follow shift" on public.cash_movements
  for select to authenticated
  using (exists (select 1 from public.shifts s where s.id = shift_id));
grant select on public.cash_movements to authenticated;
revoke insert, update, delete on public.cash_movements from anon, authenticated;
revoke insert, update, delete on public.shifts from anon, authenticated;
grant usage, select on sequence public.shift_seq to authenticated;
grant usage, select on sequence public.sample_shift_seq to authenticated;

-- ---------------------------------------------------------------------
-- open_shift
-- ---------------------------------------------------------------------
create or replace function public.open_shift(p_opening_cash integer, p_is_sample boolean default false)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_id uuid;
begin
  select * into v_profile from public.profiles where id = auth.uid() and active;
  if v_profile.id is null then
    raise exception 'Not allowed: please sign in with an active account.' using errcode = '42501';
  end if;
  if p_opening_cash is null or p_opening_cash < 0 or p_opening_cash > 10000000 then
    raise exception 'Enter an opening cash amount between RM0 and RM100,000.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.shifts where status = 'open' and is_sample = coalesce(p_is_sample, false)) then
    raise exception 'A shift is already open. Close it before opening a new one.' using errcode = 'P0001';
  end if;

  insert into public.shifts (shift_no, is_sample, opening_cash, opened_by, opened_by_name)
  values (
    case when p_is_sample then nextval('public.sample_shift_seq') else nextval('public.shift_seq') end,
    coalesce(p_is_sample, false), p_opening_cash, v_profile.id, v_profile.full_name
  )
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    -- Two devices pressed "Open shift" at the same moment
    raise exception 'A shift is already open. Close it before opening a new one.' using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------
-- shift_summary — the close-shift report, calculated from saved sales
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

  return jsonb_build_object(
    'shift', to_jsonb(v_shift),
    'sales', v_sales || jsonb_build_object('items_sold', coalesce((select sum((x ->> 'quantity')::integer) from jsonb_array_elements(v_items) x), 0)),
    'payments', v_methods,
    'items', v_items,
    'cash', jsonb_build_object(
      'opening', v_shift.opening_cash,
      'cash_sales', v_cash,
      'pay_in', v_in,
      'pay_out', v_out,
      'expected', v_shift.opening_cash + v_cash + v_in - v_out,
      'counted', v_shift.counted_cash,
      'difference', case when v_shift.counted_cash is null then null else v_shift.counted_cash - (v_shift.opening_cash + v_cash + v_in - v_out) end
    ),
    'movements', v_moves
  );
end;
$$;

-- ---------------------------------------------------------------------
-- close_shift — returns the final report
-- ---------------------------------------------------------------------
create or replace function public.close_shift(p_shift_id uuid, p_counted_cash integer default null, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_shift public.shifts;
begin
  select * into v_profile from public.profiles where id = auth.uid() and active;
  if v_profile.id is null then
    raise exception 'Not allowed: please sign in with an active account.' using errcode = '42501';
  end if;
  if p_counted_cash is not null and (p_counted_cash < 0 or p_counted_cash > 100000000) then
    raise exception 'Invalid counted cash amount.' using errcode = 'P0001';
  end if;
  select * into v_shift from public.shifts where id = p_shift_id for update;
  if v_shift.id is null then
    raise exception 'Shift not found.' using errcode = 'P0001';
  end if;
  -- Closing twice (e.g. a double tap) just returns the report again
  if v_shift.status = 'open' then
    update public.shifts set
      status = 'closed', closed_at = now(), closed_by = v_profile.id, closed_by_name = v_profile.full_name,
      counted_cash = p_counted_cash, note = nullif(left(trim(coalesce(p_note, '')), 300), '')
    where id = v_shift.id;
  end if;
  return public.shift_summary(v_shift.id);
end;
$$;

-- ---------------------------------------------------------------------
-- add_cash_movement — pay in / pay out on the open shift
-- ---------------------------------------------------------------------
create or replace function public.add_cash_movement(
  p_client_ref uuid,
  p_type text,
  p_amount integer,
  p_comment text default null,
  p_is_sample boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_existing uuid;
  v_shift public.shifts;
  v_expected integer;
  v_id uuid;
begin
  select * into v_profile from public.profiles where id = auth.uid() and active;
  if v_profile.id is null then
    raise exception 'Not allowed: please sign in with an active account.' using errcode = '42501';
  end if;
  -- The same entry submitted twice (double tap, retry) is saved once
  select id into v_existing from public.cash_movements where client_ref = p_client_ref;
  if v_existing is not null then
    return v_existing;
  end if;
  if p_type not in ('pay_in', 'pay_out') then
    raise exception 'Choose pay in or pay out.' using errcode = 'P0001';
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000000 then
    raise exception 'Enter an amount between RM0.01 and RM100,000.' using errcode = 'P0001';
  end if;
  select * into v_shift from public.shifts
  where status = 'open' and is_sample = coalesce(p_is_sample, false) for update;
  if v_shift.id is null then
    raise exception 'No shift is open. Open a shift first.' using errcode = 'P0001';
  end if;
  if p_type = 'pay_out' then
    v_expected := (public.shift_summary(v_shift.id) -> 'cash' ->> 'expected')::integer;
    if p_amount > v_expected then
      raise exception 'Pay out is more than the cash that should be in the drawer (RM%).', to_char(v_expected / 100.0, 'FM999999990.00') using errcode = 'P0001';
    end if;
  end if;
  insert into public.cash_movements (shift_id, client_ref, type, amount, comment, created_by, created_by_name)
  values (v_shift.id, p_client_ref, p_type, p_amount, nullif(left(trim(coalesce(p_comment, '')), 120), ''), v_profile.id, v_profile.full_name)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- complete_sale — now attaches every sale to a shift
-- ---------------------------------------------------------------------
create or replace function public.complete_sale(
  p_client_ref uuid,
  p_items jsonb,
  p_payment_method text,
  p_discount_type text default null,
  p_discount_value integer default 0,
  p_cash_received integer default null,
  p_is_sample boolean default false,
  p_offline boolean default false,
  p_created_at timestamptz default null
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
  end if;

  select receipt_prefix into v_prefix from public.business_settings where id = 1;
  v_receipt := case
    when p_is_sample then 'TEST-' || coalesce(v_prefix, 'INV') || '-' || lpad(nextval('public.sample_receipt_seq')::text, 6, '0')
    else coalesce(v_prefix, 'INV') || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0')
  end;

  insert into public.transactions (
    receipt_no, client_ref, created_at, subtotal, discount, total, payment_method,
    cash_received, change_due, cashier_id, cashier_name, is_sample, synced_late, shift_id
  ) values (
    v_receipt, p_client_ref, v_created, v_subtotal, v_discount, v_total, p_payment_method,
    case when p_payment_method = 'cash' then p_cash_received end,
    case when p_payment_method = 'cash' then p_cash_received - v_total end,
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

-- Deleting sample data also removes training shifts
create or replace function public.delete_sample_data()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can delete sample data.' using errcode = '42501';
  end if;
  -- Only rows flagged as sample. Real sales (is_sample = false) are never touched.
  delete from public.transactions where is_sample = true;
  get diagnostics v_count = row_count;
  delete from public.shifts where is_sample = true;
  return v_count;
end;
$$;

revoke execute on function public.open_shift(integer, boolean) from public, anon;
revoke execute on function public.shift_summary(uuid) from public, anon;
revoke execute on function public.close_shift(uuid, integer, text) from public, anon;
grant execute on function public.open_shift(integer, boolean) to authenticated;
grant execute on function public.shift_summary(uuid) to authenticated;
grant execute on function public.close_shift(uuid, integer, text) to authenticated;
revoke execute on function public.add_cash_movement(uuid, text, integer, text, boolean) from public, anon;
grant execute on function public.add_cash_movement(uuid, text, integer, text, boolean) to authenticated;

-- Live updates: every device sees a shift open or close straight away
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shifts'
  ) then
    alter publication supabase_realtime add table public.shifts;
  end if;
end;
$$;

commit;

select 'Shifts ready' as result;
