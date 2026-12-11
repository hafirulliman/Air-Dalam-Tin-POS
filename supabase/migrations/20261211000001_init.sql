-- =====================================================================
-- Air Dalam Tin POS — database schema
-- One business, one owner, one or more cashier accounts.
--
-- Money is stored in SEN (whole numbers): RM16.00 = 1600.
-- Sales are only created through the complete_sale() function, which
-- re-prices every item from the products table, so the tablet can never
-- send its own prices or totals.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Users (profile for each Supabase Auth account)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'cashier' check (role in ('owner', 'cashier')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- The very first account becomes the owner; every later account is a cashier.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    case when exists (select 1 from public.profiles where role = 'owner') then 'cashier' else 'owner' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role helpers used by the security policies
create or replace function public.current_role_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_role_name() = 'owner', false)
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_role_name() is not null
$$;

-- Start of "today" in Malaysia time (used to limit what cashiers can see)
create or replace function public.business_today_start()
returns timestamptz
language sql
stable
as $$
  select (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur')) at time zone 'Asia/Kuala_Lumpur'
$$;

-- ---------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 40),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index categories_name_key on public.categories (lower(name));

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  category_id uuid not null references public.categories (id) on delete restrict,
  price integer not null check (price > 0 and price <= 10000000),
  tint text not null default '#c9b36a',
  topping text,
  image_url text,
  active boolean not null default true,
  archived boolean not null default false,
  track_stock boolean not null default false,
  stock integer not null default 0,
  low_stock_threshold integer not null default 10 check (low_stock_threshold >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);

create table public.payment_methods (
  code text primary key check (code in ('cash', 'qr', 'card')),
  label text not null,
  sort_order integer not null default 0,
  active boolean not null default true
);

-- Exactly one row (id = 1)
create table public.business_settings (
  id integer primary key default 1 check (id = 1),
  name text not null default 'Air Dalam Tin',
  tagline text not null default '',
  address text not null default '',
  phone text not null default '',
  receipt_prefix text not null default 'INV' check (receipt_prefix ~ '^[A-Z0-9]{1,6}$'),
  receipt_footer text not null default '',
  default_low_stock integer not null default 10 check (default_low_stock >= 0),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Sales
-- ---------------------------------------------------------------------
-- Real and sample sales have separate counters, so test sales never leave
-- gaps in the real receipt numbers.
create sequence public.receipt_seq;
create sequence public.sample_receipt_seq;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique,
  -- Generated on the device for every checkout; the same value twice = the same sale
  client_ref uuid not null unique,
  created_at timestamptz not null default now(),
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  total integer not null check (total >= 0),
  payment_method text not null references public.payment_methods (code),
  cash_received integer check (cash_received is null or cash_received >= 0),
  change_due integer check (change_due is null or change_due >= 0),
  cashier_id uuid references public.profiles (id) on delete set null,
  cashier_name text not null default '',
  status text not null default 'completed' check (status in ('completed', 'voided')),
  -- Sample / training sales are kept apart from real business sales
  is_sample boolean not null default false,
  -- Sale recorded while the device was offline and synced later
  synced_late boolean not null default false,
  voided_at timestamptz,
  voided_by uuid references public.profiles (id) on delete set null
);
create index transactions_created_idx on public.transactions (is_sample, created_at desc);

create table public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total integer not null check (line_total >= 0)
);
create index transaction_items_tx_idx on public.transaction_items (transaction_id);
create index transaction_items_product_idx on public.transaction_items (product_id);

-- ---------------------------------------------------------------------
-- Inventory movements
-- ---------------------------------------------------------------------
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  type text not null check (type in ('restock', 'sale', 'adjustment', 'wastage', 'void')),
  quantity integer not null,
  balance_after integer not null,
  note text,
  transaction_id uuid references public.transactions (id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text not null default ''
);
create index stock_movements_product_idx on public.stock_movements (product_id, created_at desc);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.payment_methods enable row level security;
alter table public.business_settings enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;
alter table public.stock_movements enable row level security;

-- Profiles: everyone sees their own; the owner sees and manages all.
create policy "profiles: read own or owner" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_owner());
create policy "profiles: owner updates" on public.profiles
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- Catalogue & settings: staff read, owner writes.
create policy "categories: staff read" on public.categories for select to authenticated using (public.is_staff());
create policy "categories: owner insert" on public.categories for insert to authenticated with check (public.is_owner());
create policy "categories: owner update" on public.categories for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "categories: owner delete" on public.categories for delete to authenticated using (public.is_owner());

create policy "products: staff read" on public.products for select to authenticated using (public.is_staff());
create policy "products: owner insert" on public.products for insert to authenticated with check (public.is_owner());
create policy "products: owner update" on public.products for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "products: owner delete" on public.products for delete to authenticated using (public.is_owner());

create policy "payment methods: staff read" on public.payment_methods for select to authenticated using (public.is_staff());
create policy "payment methods: owner update" on public.payment_methods for update to authenticated using (public.is_owner()) with check (public.is_owner());

create policy "business: staff read" on public.business_settings for select to authenticated using (public.is_staff());
create policy "business: owner update" on public.business_settings for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- Sales: owner reads everything; a cashier reads only today's sales.
-- Nobody can insert/update/delete directly — only through the functions below.
create policy "transactions: owner or today" on public.transactions
  for select to authenticated
  using (public.is_owner() or (public.is_staff() and created_at >= public.business_today_start()));

create policy "transaction items: follow transaction" on public.transaction_items
  for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));

create policy "stock movements: owner read" on public.stock_movements
  for select to authenticated using (public.is_owner());

-- Products: keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger business_touch before update on public.business_settings
  for each row execute function public.touch_updated_at();

-- An owner must not be able to remove the last active owner (lock-out protection)
create or replace function public.protect_last_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and old.active and (new.role <> 'owner' or not new.active) then
    if not exists (select 1 from public.profiles where role = 'owner' and active and id <> old.id) then
      raise exception 'There must always be at least one active owner.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_protect_owner before update on public.profiles
  for each row execute function public.protect_last_owner();

-- =====================================================================
-- complete_sale — the ONLY way a sale is created
-- =====================================================================
-- p_items: [{"product_id": "...", "quantity": 2}, ...]
-- p_offline: the sale happened while offline and is being synced later;
--            the money is already taken, so low stock must not reject it.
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

  -- Offline sales keep the time they really happened (never in the future)
  v_created := case when p_offline and p_created_at is not null then least(p_created_at, now()) else now() end;
  select receipt_prefix into v_prefix from public.business_settings where id = 1;
  v_receipt := case
    when p_is_sample then 'TEST-' || coalesce(v_prefix, 'INV') || '-' || lpad(nextval('public.sample_receipt_seq')::text, 6, '0')
    else coalesce(v_prefix, 'INV') || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0')
  end;

  insert into public.transactions (
    receipt_no, client_ref, created_at, subtotal, discount, total, payment_method,
    cash_received, change_due, cashier_id, cashier_name, is_sample, synced_late
  ) values (
    v_receipt, p_client_ref, v_created, v_subtotal, v_discount, v_total, p_payment_method,
    case when p_payment_method = 'cash' then p_cash_received end,
    case when p_payment_method = 'cash' then p_cash_received - v_total end,
    v_profile.id, v_profile.full_name, p_is_sample, p_offline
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

-- Owner only: cancel a sale (kept in history, excluded from totals, stock returned)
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

-- Owner only: stock changes (restock, wastage, set counted amount)
create or replace function public.adjust_stock(
  p_product_id uuid,
  p_type text,
  p_amount integer,
  p_note text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products;
  v_new integer;
  v_name text;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can change stock.' using errcode = '42501';
  end if;
  if p_type not in ('restock', 'wastage', 'adjustment') or p_amount is null or p_amount < 0 or p_amount > 1000000 then
    raise exception 'Invalid stock change.' using errcode = 'P0001';
  end if;
  select * into v_product from public.products where id = p_product_id for update;
  if v_product.id is null then raise exception 'Product not found.' using errcode = 'P0001'; end if;

  v_new := case p_type
    when 'restock' then v_product.stock + p_amount
    when 'wastage' then greatest(v_product.stock - p_amount, 0)
    else p_amount
  end;
  select full_name into v_name from public.profiles where id = auth.uid();
  update public.products set stock = v_new, track_stock = true where id = p_product_id;
  insert into public.stock_movements (product_id, type, quantity, balance_after, note, created_by, created_by_name)
  values (p_product_id, p_type, v_new - v_product.stock, v_new, nullif(trim(coalesce(p_note, '')), ''), auth.uid(), coalesce(v_name, ''));
  return v_new;
end;
$$;

-- ---------------------------------------------------------------------
-- Sample data tools (owner only). Sample sales are flagged is_sample and
-- never mixed with, or affect, real sales or real stock.
-- ---------------------------------------------------------------------
create or replace function public.generate_sample_sales(p_days integer default 14)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date;
  v_orders integer;
  v_count integer := 0;
  v_tx_id uuid;
  v_created timestamptz;
  v_lines integer;
  v_product record;
  v_qty integer;
  v_subtotal integer;
  v_method text;
  v_total integer;
  v_cash integer;
  v_name text;
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  i integer;
  j integer;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can create sample data.' using errcode = '42501';
  end if;
  if p_days < 1 or p_days > 90 then
    raise exception 'Choose between 1 and 90 days.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.products where active and not archived) then
    raise exception 'Add at least one product first.' using errcode = 'P0001';
  end if;
  select full_name into v_name from public.profiles where id = auth.uid();

  for d in 0 .. p_days - 1 loop
    v_day := v_today - d;
    v_orders := 45 + floor(random() * 40)::integer
      + case when extract(isodow from v_day) >= 6 then 25 else 0 end;
    for i in 1 .. v_orders loop
      -- Busier at lunch and evening, trading 10am–10pm Malaysia time
      v_created := (v_day + make_interval(hours => (array[10,11,12,12,13,13,14,15,16,17,17,18,18,19,19,20,21])[1 + floor(random() * 17)::integer],
                                          mins => floor(random() * 60)::integer)) at time zone 'Asia/Kuala_Lumpur';
      continue when v_created > now();

      v_tx_id := gen_random_uuid();
      v_subtotal := 0;
      v_lines := case when random() < 0.65 then 1 when random() < 0.85 then 2 else 3 end;
      insert into public.transactions (id, receipt_no, client_ref, created_at, subtotal, discount, total, payment_method, cashier_id, cashier_name, is_sample)
      values (v_tx_id, 'TEST-' || lpad(nextval('public.sample_receipt_seq')::text, 6, '0'), gen_random_uuid(), v_created, 0, 0, 0, 'cash', auth.uid(), coalesce(v_name, ''), true);

      for j in 1 .. v_lines loop
        select id, name, price into v_product from public.products
          where active and not archived order by random() limit 1;
        v_qty := case when random() < 0.85 then 1 else 2 end;
        insert into public.transaction_items (transaction_id, product_id, name, unit_price, quantity, line_total)
        values (v_tx_id, v_product.id, v_product.name, v_product.price, v_qty, v_product.price * v_qty);
        v_subtotal := v_subtotal + v_product.price * v_qty;
      end loop;

      v_method := case when random() < 0.55 then 'cash' when random() < 0.8 then 'qr' else 'card' end;
      v_total := v_subtotal;
      v_cash := case when v_method = 'cash' then (ceil(v_total / 1000.0) * 1000)::integer end;
      update public.transactions
        set subtotal = v_subtotal, total = v_total, payment_method = v_method,
            cash_received = v_cash, change_due = case when v_cash is not null then v_cash - v_total end
        where id = v_tx_id;
      v_count := v_count + 1;
    end loop;
  end loop;
  return v_count;
end;
$$;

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
  return v_count;
end;
$$;

-- Functions are callable by signed-in users only (each checks the role itself)
revoke execute on function public.complete_sale(uuid, jsonb, text, text, integer, integer, boolean, boolean, timestamptz) from public, anon;
revoke execute on function public.void_sale(uuid) from public, anon;
revoke execute on function public.adjust_stock(uuid, text, integer, text) from public, anon;
revoke execute on function public.generate_sample_sales(integer) from public, anon;
revoke execute on function public.delete_sample_data() from public, anon;
grant execute on function public.complete_sale(uuid, jsonb, text, text, integer, integer, boolean, boolean, timestamptz) to authenticated;
grant execute on function public.void_sale(uuid) to authenticated;
grant execute on function public.adjust_stock(uuid, text, integer, text) to authenticated;
grant execute on function public.generate_sample_sales(integer) to authenticated;
grant execute on function public.delete_sample_data() to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- =====================================================================
-- Realtime: the owner dashboard listens to these tables
-- =====================================================================
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.business_settings;

-- =====================================================================
-- Product photos (Supabase Storage)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "product images: public read" on storage.objects
  for select using (bucket_id = 'product-images');
create policy "product images: owner upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_owner());
create policy "product images: owner update" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_owner());
create policy "product images: owner delete" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_owner());

-- =====================================================================
-- Starting data: payment methods, settings, categories and the menu.
-- Products and prices can all be edited in the app.
-- =====================================================================
insert into public.payment_methods (code, label, sort_order) values
  ('cash', 'Cash', 1), ('qr', 'QR Pay', 2), ('card', 'Card', 3);

insert into public.business_settings (id, name, tagline, address, phone, receipt_prefix, receipt_footer)
values (1, 'Air Dalam Tin', 'Minuman sejuk dalam tin', '', '', 'INV', 'Terima kasih! Thank you, come again.');

insert into public.categories (name, sort_order) values
  ('Tea', 1), ('Sparkle', 2), ('Choc Ovaltine', 3), ('Yogurt', 4), ('Yakult', 5), ('Milky', 6), ('Others', 7);

insert into public.products (name, category_id, price, tint, topping)
select v.name, c.id, v.price, v.tint, v.topping
from (values
  ('Tea', 'Tea', 600, '#c9b36a', null),
  ('Lemon Tea', 'Tea', 600, '#e0a83c', null),
  ('Tea Sparkle', 'Sparkle', 700, '#d9a441', null),
  ('Lychee Sparkle', 'Sparkle', 700, '#f1c9cf', null),
  ('Choc Ovaltine', 'Choc Ovaltine', 800, '#8a5a3b', '#e8d5bf'),
  ('Yogurt', 'Yogurt', 800, '#d7d3f2', null),
  ('Yakult', 'Yakult', 800, '#ef9aa8', null),
  ('Milky', 'Milky', 700, '#e9dcc4', null),
  ('Rootbeer Cloud', 'Others', 900, '#5b3420', '#efe4d2'),
  ('Coconut', 'Others', 900, '#f1ead8', null)
) as v(name, category, price, tint, topping)
join public.categories c on c.name = v.category;
