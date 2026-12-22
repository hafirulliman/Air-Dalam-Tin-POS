-- DEMO DATA FOR THE PROMO VIDEO SCREENSHOTS — LOCAL TEST DATABASE ONLY.
-- Never run this in the real Supabase project: it deletes every sale.
-- It refuses to run unless the local test account owner@test.local exists.
-- Uses the real menu (products table); all sales here are invented.
do $$
declare
  v_owner uuid; v_cashier uuid; v_shift uuid;
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_day date; v_orders int; v_created timestamptz; v_tx uuid;
  v_cutoff timestamptz := (v_today + time '21:15') at time zone 'Asia/Kuala_Lumpur';
  v_sub int; v_lines int; v_p record; v_qty int; v_m text; v_cash int; v_qr int; r float;
begin
  select id into v_owner from auth.users where email = 'owner@test.local';
  select id into v_cashier from auth.users where email = 'cashier@test.local';
  if v_owner is null or v_cashier is null then
    raise exception 'Not the local test database. Stopping.';
  end if;

  update public.profiles set full_name = 'Owner' where id = v_owner;
  update public.profiles set full_name = 'Aina' where id = v_cashier;

  update public.products set track_stock = false where track_stock;

  delete from public.refund_items; delete from public.refunds;
  delete from public.cash_movements; delete from public.transactions; delete from public.shifts;
  perform setval('public.receipt_seq', 1000);

  insert into public.shifts (shift_no, opened_at, opened_by, opened_by_name, opening_cash)
  values (42, (v_today + time '09:45') at time zone 'Asia/Kuala_Lumpur', v_cashier, 'Aina', 10000)
  returning id into v_shift;

  for d in reverse 52 .. 0 loop
    v_day := v_today - d;
    v_orders := 40 + floor(random() * 30)::int + case when extract(isodow from v_day) >= 5 then 30 else 0 end
      + case when d = 0 then 45 else 0 end;  -- a busy event day today
    for i in 1 .. v_orders loop
      v_created := (v_day + make_interval(
          hours => (array[10,11,12,12,13,13,14,15,16,17,17,18,18,19,19,20,21])[1 + floor(random() * 17)::int],
          mins => floor(random() * 60)::int)) at time zone 'Asia/Kuala_Lumpur';
      -- the screenshots are taken with the browser clock set to 21:20 today
      continue when v_created > v_cutoff;
      v_tx := gen_random_uuid(); v_sub := 0;
      v_lines := case when random() < 0.6 then 1 when random() < 0.85 then 2 else 3 end;
      insert into public.transactions (id, receipt_no, client_ref, created_at, recorded_at, subtotal, total, payment_method, cashier_id, cashier_name, shift_id)
      values (v_tx, 'INV-' || lpad(nextval('public.receipt_seq')::text, 6, '0'), gen_random_uuid(), v_created, v_created, 0, 0, 'cash', v_cashier, 'Aina',
              case when d = 0 then v_shift end);
      for j in 1 .. v_lines loop
        -- Milky and Yakult sell best
        select id, name, price into v_p from public.products p
          where active and not archived
          order by random() * (case when name ~ 'Milky|Yakult|Choco' then 0.5 else 1 end) limit 1;
        v_qty := case when random() < 0.8 then 1 else 2 end;
        insert into public.transaction_items (transaction_id, product_id, name, unit_price, quantity, line_total)
        values (v_tx, v_p.id, v_p.name, v_p.price, v_qty, v_p.price * v_qty);
        v_sub := v_sub + v_p.price * v_qty;
      end loop;
      r := random();
      v_m := case when r < 0.5 then 'cash' when r < 0.88 then 'qr' else 'split' end;
      v_qr := case when v_m = 'split' then greatest(100, (v_sub / 2 / 100) * 100) end;
      v_cash := case when v_m = 'cash' then (ceil(v_sub / 1000.0) * 1000)::int
                     when v_m = 'split' then v_sub - v_qr end;
      update public.transactions set subtotal = v_sub, total = v_sub, payment_method = v_m, qr_amount = v_qr,
        cash_received = v_cash, change_due = case when v_m = 'cash' then v_cash - v_sub when v_m = 'split' then 0 end
      where id = v_tx;
    end loop;
  end loop;
end $$;

select count(*) as demo_sales, sum(total)/100.0 as rm from public.transactions;
