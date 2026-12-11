-- Air Dalam Tin menu (27 drinks in 6 categories).
--
-- Safe to run more than once:
-- - categories and drinks with the same name are updated, not duplicated
-- - drinks NOT on this menu are archived (hidden from the POS), never
--   deleted, so past sales and receipts keep their history
-- - stock settings and photos of existing drinks are not touched
--
-- Colour of each category (also used for the drink picture):
--   Milky = red, Sparkle = orange, Tea = green, Yakult = purple,
--   Yogurt = blue, Cloud = grey

begin;

create temp table _menu_categories (name text, sort_order int, tint text, topping text) on commit drop;
insert into _menu_categories values
  ('Milky',   1, '#c94a42', '#f3e6d6'),
  ('Sparkle', 2, '#e8823a', null),
  ('Tea',     3, '#4f8a43', null),
  ('Yakult',  4, '#7a3bb0', null),
  ('Yogurt',  5, '#3a72c9', null),
  ('Cloud',   6, '#6b6b6b', '#efe4d2');

create temp table _menu (name text, category text, price int) on commit drop;
insert into _menu values
  -- Milky (red)
  ('Choco Berry',           'Milky',   1200),
  ('Choco Dream',           'Milky',   1000),
  ('Choco Mint',            'Milky',   1200),
  ('Cookies Crunch',        'Milky',   1200),
  ('Lychee Milky',          'Milky',   1000),
  ('Mango Milky',           'Milky',   1000),
  ('Peach Milky',           'Milky',   1000),
  ('Strawberry Milky',      'Milky',   1000),
  -- Sparkle (orange)
  ('Lemon Sparkle',         'Sparkle',  900),
  ('Lychee Sparkle',        'Sparkle',  900),
  ('Mango Sparkle',         'Sparkle',  900),
  ('Mint Sparkle',          'Sparkle',  900),
  ('Peach Sparkle',         'Sparkle',  900),
  -- Tea (green)
  ('Lemon Tea',             'Tea',      800),
  ('Lychee Tea',            'Tea',      800),
  ('Mango Tea',             'Tea',      800),
  ('Mint Tea',              'Tea',      800),
  ('Peach Tea',             'Tea',      800),
  -- Yakult (purple)
  ('Lychee Yakult Pop',     'Yakult',  1100),
  ('Mango Yakult Pop',      'Yakult',  1100),
  ('Peach Yakult Pop',      'Yakult',  1100),
  ('Strawberry Yakult Pop', 'Yakult',  1100),
  -- Yogurt (blue)
  ('Lychee Yogurt',         'Yogurt',  1200),
  ('Mango Yogurt',          'Yogurt',  1200),
  ('Peach Yogurt',          'Yogurt',  1200),
  ('Strawberry Yogurt',     'Yogurt',  1200),
  -- Cloud (grey)
  ('Rootbeer Cloud',        'Cloud',   1100);

-- 1. Categories: add or update, then hide the ones not on this menu
insert into public.categories (name, sort_order, active)
select name, sort_order, true from _menu_categories
on conflict ((lower(name))) do update set sort_order = excluded.sort_order, active = true;

update public.categories c
set active = false
where not exists (select 1 from _menu_categories m where lower(m.name) = lower(c.name));

-- 2. Drinks already in the system (same name): new price, category and colour
update public.products p
set category_id = c.id,
    price = m.price,
    tint = mc.tint,
    topping = mc.topping,
    active = true,
    archived = false
from _menu m
join _menu_categories mc on mc.name = m.category
join public.categories c on lower(c.name) = lower(m.category)
where lower(p.name) = lower(m.name);

-- 3. New drinks
insert into public.products (name, category_id, price, tint, topping)
select m.name, c.id, m.price, mc.tint, mc.topping
from _menu m
join _menu_categories mc on mc.name = m.category
join public.categories c on lower(c.name) = lower(m.category)
where not exists (select 1 from public.products p where lower(p.name) = lower(m.name));

-- 4. Drinks not on this menu: hide from the POS (kept for sales history)
update public.products p
set active = false, archived = true
where not exists (select 1 from _menu m where lower(m.name) = lower(p.name));

commit;

-- Check: should list 27 drinks
select c.name as category, p.name as drink, to_char(p.price / 100.0, 'FM990.00') as price_rm
from public.products p
join public.categories c on c.id = p.category_id
where not p.archived
order by c.sort_order, p.name;
