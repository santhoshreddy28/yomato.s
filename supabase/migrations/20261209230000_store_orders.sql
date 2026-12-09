-- Store / Promotion orders.
--   * A student buys a promotion after an explicit confirmation. No game, no discount.
--   * The order is stored with section = 'store'. Delivery accounts never see it
--     (delivery_section_allowed('store') is false and the orders policy hides it),
--     so only the admin portal receives it.
--   * The admin completes the order by entering the student's OTP (plus an optional note).
--   * Store orders do not touch the earnings ledger (the ₹10 / ₹5 split is for food deliveries).
-- Run this once in the Supabase SQL editor. It is safe to run again.

alter table public.orders add column if not exists fulfilment_note text;

-- 1) keep section = 'store' when order_items are inserted
create or replace function public.sync_order_section()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_section text;
begin
  if (select section from public.orders where id = new.order_id) = 'store' then return new; end if;
  select case when count(distinct m.section) = 1 then min(m.section) else 'mixed' end
    into v_section
  from public.order_items i join public.menu_items m on m.id = i.menu_item_id
  where i.order_id = new.order_id;
  update public.orders set section = coalesce(v_section, 'rice') where id = new.order_id;
  return new;
end;
$$;

-- 2) store orders never create earnings rows
create or replace function public.record_order_earnings()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_net integer; v_next integer; v_last public.earnings_ledger%rowtype; s record; v_items integer;
begin
  if coalesce(new.section, 'rice') = 'store' then return new; end if;
  if tg_op = 'UPDATE' and new.status::text is not distinct from old.status::text then return new; end if;

  select coalesce(sum(case kind when 'delivery' then 1 when 'reversal' then -1 else 0 end), 0),
         coalesce(max(event_no), 0)
    into v_net, v_next
    from public.earnings_ledger where order_id = new.id;

  if new.status::text = 'Delivered' and v_net <= 0 then
    select coalesce(sum(quantity), 0) into v_items from public.order_items where order_id = new.id;
    select * into s from public.earnings_split(new.total, new.discount);
    insert into public.earnings_ledger(order_id, event_no, kind, section, order_count, items_qty, paid, subtotal,
                                       game_discount, admin_share, delivery_fee, rider_share)
    values (new.id, v_next + 1, 'delivery', coalesce(new.section, 'rice'), 1, v_items, coalesce(new.total, 0),
            coalesce(new.subtotal, 0), coalesce(new.discount, 0), s.admin_share, s.delivery_fee, s.rider_share);
  elsif new.status::text <> 'Delivered' and v_net > 0 then
    select * into v_last from public.earnings_ledger
     where order_id = new.id and kind = 'delivery' order by event_no desc limit 1;
    insert into public.earnings_ledger(order_id, event_no, kind, section, order_count, items_qty, paid, subtotal,
                                       game_discount, admin_share, delivery_fee, rider_share, note)
    values (new.id, v_next + 1, 'reversal', v_last.section, -1, -v_last.items_qty, -v_last.paid, -v_last.subtotal,
            -v_last.game_discount, -v_last.admin_share, -v_last.delivery_fee, -v_last.rider_share,
            'order moved from Delivered to ' || new.status::text);
  end if;
  return new;
end;
$$;

-- 3) delivery accounts cannot read store orders
drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select to authenticated using (
  user_id = auth.uid()
  or public.my_role() = 'admin'
  or (public.my_role() = 'delivery' and section <> 'store'
      and (business = public.my_business() or public.my_business() = 'both'))
);

-- 4) the student's confirmed purchase of a promotion
create or replace function public.place_store_order(p_key uuid, p_promo uuid, p_details jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_order uuid; v_room text; pr public.promotions;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select id into v_order from public.orders where idempotency_key = p_key and user_id = auth.uid();
  if found then return v_order; end if;
  v_room := regexp_replace(coalesce(p_details->>'room',''), '\D', '', 'g');
  if length(trim(coalesce(p_details->>'name',''))) < 1 then raise exception 'Enter your name'; end if;
  if coalesce(p_details->>'phone','') !~ '^\d{10}$' then raise exception 'Enter a valid 10-digit mobile number'; end if;
  if coalesce(p_details->>'block','') not in ('A','B') then raise exception 'Choose Block A or B'; end if;
  if v_room !~ '^\d{3,4}$' then raise exception 'Enter a valid room number'; end if;
  select * into pr from public.promotions
   where id = p_promo and is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now());
  if not found then raise exception 'This offer is no longer available'; end if;
  if pr.price is null then raise exception 'This offer cannot be ordered in the app'; end if;
  insert into public.orders(user_id, customer_name, phone, block, floor, room, subtotal, discount, total, shift, idempotency_key, business, section)
  values (auth.uid(), left(trim(p_details->>'name'), 80), p_details->>'phone', p_details->>'block', v_room::int / 100, v_room,
          pr.price, 0, pr.price, 1, p_key, 'food', 'store') returning id into v_order;
  insert into public.order_items(order_id, menu_item_id, item_name, quantity, unit_price)
  values (v_order, null, pr.title, 1, pr.price);
  update public.orders set section = 'store' where id = v_order;
  update public.profiles set full_name = left(trim(p_details->>'name'), 80), phone = p_details->>'phone', block = p_details->>'block',
    floor = v_room::int / 100, room = v_room where id = auth.uid();
  return v_order;
end;
$$;
revoke all on function public.place_store_order(uuid, uuid, jsonb) from public, anon;
grant execute on function public.place_store_order(uuid, uuid, jsonb) to authenticated;

-- 5) the admin hands over the item: enters the student's OTP (+ optional note) and the order is delivered
create or replace function public.admin_complete_store_order(p_id uuid, p_otp text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders; s private.order_delivery_otps;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.section <> 'store' then raise exception 'Only store orders are completed here'; end if;
  if o.status in ('Delivered', 'Cancelled') then raise exception 'This order is already %', lower(o.status); end if;
  select * into s from private.order_delivery_otps where order_id = p_id for update;
  if not found then raise exception 'Delivery OTP is not available'; end if;
  if s.attempts >= 5 then return jsonb_build_object('ok', false, 'message', 'Too many wrong attempts for this order.'); end if;
  if coalesce(p_otp !~ '^[0-9]{4}$', true) or p_otp is distinct from s.otp then
    update private.order_delivery_otps set attempts = attempts + 1 where order_id = p_id;
    return jsonb_build_object('ok', false, 'message', 'That OTP is incorrect.');
  end if;
  update private.order_delivery_otps set verified_at = clock_timestamp() where order_id = p_id;
  update public.orders set status = 'Delivered', fulfilment_note = nullif(left(trim(coalesce(p_note, '')), 200), '') where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.admin_complete_store_order(uuid, text, text) from public, anon;
grant execute on function public.admin_complete_store_order(uuid, text, text) to authenticated;

-- 6) Make sure the status / permission functions are the latest versions, whichever older SQL files were run.
--    (Older versions answered "This order belongs to another service" / "Unsupported order status" to the admin.)
create or replace function public.delivery_section_allowed(p_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() = 'admin'
    or (
      public.my_role() = 'delivery'
      and p_section <> 'store'
      and exists (
        select 1 from public.profiles pr
        where pr.id = auth.uid()
          and case coalesce(pr.delivery_scope, 'food')
                when 'food'   then p_section in ('rice', 'food')
                when 'juices' then p_section in ('juices', 'maggie')
                when 'maggie' then p_section = 'maggie'
                else false
              end
      )
    );
$$;
revoke all on function public.delivery_section_allowed(text) from public, anon;
grant execute on function public.delivery_section_allowed(text) to authenticated;

drop policy if exists admin_all_orders on public.orders;
create policy admin_all_orders on public.orders for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
drop policy if exists admin_all_order_items on public.order_items;
create policy admin_all_order_items on public.order_items for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

create or replace function public.set_food_order_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  role_ text := public.my_role();
  r record;
begin
  if role_ is null or role_ not in ('admin', 'delivery') then raise exception 'Not allowed'; end if;
  if p_status not in ('Placed', 'Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Delivered', 'Cancelled') then
    raise exception 'Unsupported order status';
  end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = p_status then return; end if;

  if role_ = 'delivery' then
    if o.section = 'store' then raise exception 'Not allowed'; end if;   -- store orders are admin-only
    if public.my_business() not in ('food', 'both') then raise exception 'Not allowed'; end if;
    if o.status in ('Cancelled', 'Delivered') then raise exception '% orders are final', o.status; end if;
    if p_status <> 'Cancelled' and not (
      (o.status = 'Placed' and p_status = 'Accepted') or
      (o.status = 'Accepted' and p_status = 'Preparing') or
      (o.status = 'Preparing' and p_status = 'Ready for pickup') or
      (o.status = 'Ready for pickup' and p_status = 'Out for delivery')
    ) then raise exception 'Order must follow the delivery workflow'; end if;
  end if;

  if p_status = 'Cancelled' then
    update public.menu_items m set stock = m.stock + i.quantity
      from public.order_items i
     where i.order_id = o.id and m.id = i.menu_item_id and m.stock is not null;
    if o.game_challenge_id is not null then
      update public.game_challenges set used = false where id = o.game_challenge_id;
    end if;
  elsif o.status = 'Cancelled' then   -- admin reopening a cancelled order: take the stock back
    for r in select m.name, m.stock, i.quantity from public.order_items i
             join public.menu_items m on m.id = i.menu_item_id where i.order_id = o.id and m.stock is not null for update of m loop
      if r.stock < r.quantity then raise exception 'Not enough stock to reopen this order: %', r.name; end if;
    end loop;
    update public.menu_items m set stock = m.stock - i.quantity
      from public.order_items i
     where i.order_id = o.id and m.id = i.menu_item_id and m.stock is not null;
    if o.game_challenge_id is not null then
      update public.game_challenges set used = true where id = o.game_challenge_id;
    end if;
  end if;

  update public.orders set status = p_status, business = 'food' where id = p_id;
  if p_status = 'Delivered' then
    update private.order_delivery_otps set verified_at = coalesce(verified_at, clock_timestamp()) where order_id = p_id;
  end if;
end;
$$;
revoke all on function public.set_food_order_status(uuid, text) from public, anon;
grant execute on function public.set_food_order_status(uuid, text) to authenticated;

-- 7) Store orders have their own status function, so they never depend on older status/permission SQL.
--    "Delivered" is only reachable through admin_complete_store_order (OTP).
create or replace function public.admin_set_store_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_status not in ('Placed', 'Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Cancelled') then
    raise exception 'Use the OTP box to mark a store order delivered';
  end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.section <> 'store' then raise exception 'This is not a store order'; end if;
  if o.status = 'Delivered' then raise exception 'Delivered orders are final'; end if;
  update public.orders set status = p_status where id = p_id;
end;
$$;
revoke all on function public.admin_set_store_status(uuid, text) from public, anon;
grant execute on function public.admin_set_store_status(uuid, text) to authenticated;

-- 8) Admin controls EVERY order (Snacks, Maggie, Juice/Bakery and Store) with two functions that do not
--    depend on any older status SQL: change status, and deliver by entering the student's OTP.
create or replace function public.admin_set_order_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_status not in ('Placed', 'Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Cancelled') then
    raise exception 'Enter the student''s OTP to mark an order delivered';
  end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = p_status then return; end if;
  if o.status = 'Delivered' then raise exception 'Delivered orders are final'; end if;
  if p_status = 'Cancelled' then
    update public.menu_items m set stock = m.stock + i.quantity
      from public.order_items i where i.order_id = o.id and m.id = i.menu_item_id and m.stock is not null;
    if o.game_challenge_id is not null then update public.game_challenges set used = false where id = o.game_challenge_id; end if;
  elsif o.status = 'Cancelled' then   -- reopening: take the stock back
    for r in select m.name, m.stock, i.quantity from public.order_items i
             join public.menu_items m on m.id = i.menu_item_id where i.order_id = o.id and m.stock is not null for update of m loop
      if r.stock < r.quantity then raise exception 'Not enough stock to reopen this order: %', r.name; end if;
    end loop;
    update public.menu_items m set stock = m.stock - i.quantity
      from public.order_items i where i.order_id = o.id and m.id = i.menu_item_id and m.stock is not null;
    if o.game_challenge_id is not null then update public.game_challenges set used = true where id = o.game_challenge_id; end if;
  end if;
  update public.orders set status = p_status where id = p_id;
end;
$$;
revoke all on function public.admin_set_order_status(uuid, text) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text) to authenticated;

create or replace function public.admin_complete_order(p_id uuid, p_otp text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders; s private.order_delivery_otps;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status in ('Delivered', 'Cancelled') then raise exception 'This order is already %', lower(o.status); end if;
  select * into s from private.order_delivery_otps where order_id = p_id for update;
  if not found then raise exception 'Delivery OTP is not available'; end if;
  if s.attempts >= 5 then return jsonb_build_object('ok', false, 'message', 'Too many wrong attempts for this order.'); end if;
  if coalesce(p_otp !~ '^[0-9]{4}$', true) or p_otp is distinct from s.otp then
    update private.order_delivery_otps set attempts = attempts + 1 where order_id = p_id;
    return jsonb_build_object('ok', false, 'message', 'That OTP is incorrect.');
  end if;
  update private.order_delivery_otps set verified_at = clock_timestamp() where order_id = p_id;
  update public.orders set status = 'Delivered', fulfilment_note = nullif(left(trim(coalesce(p_note, '')), 200), '') where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.admin_complete_order(uuid, text, text) from public, anon;
grant execute on function public.admin_complete_order(uuid, text, text) to authenticated;
