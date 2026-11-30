-- Apply the Maggie vegetable choice on the server as well as in the UI.
create or replace function public.place_order(p_key uuid, p_items jsonb, p_details jsonb, p_challenge uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_t time := (now() at time zone 'Asia/Kolkata')::time;
  v_open time; v_close time; v_section text := coalesce(p_details->>'section', 'rice');
  v_shift smallint := case when v_section = 'rice' then 1 else null end;
  v_order uuid; v_sub numeric := 0; v_disc numeric := 0; v_room text;
  v_n int; v_ids int; v_item_count int := 0; v_challenge uuid;
  v_add_veg boolean := coalesce((p_details->>'maggie_vegetables')::boolean, true);
  r record; c public.game_challenges;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select id into v_order from public.orders where idempotency_key = p_key and user_id = auth.uid();
  if found then return v_order; end if;
  if v_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;
  if not exists (select 1 from public.section_config where section = v_section and enabled) then raise exception 'This section is currently closed'; end if;
  v_room := regexp_replace(coalesce(p_details->>'room', ''), '\D', '', 'g');
  if length(trim(coalesce(p_details->>'name', ''))) < 1 then raise exception 'Enter your name'; end if;
  if coalesce(p_details->>'phone', '') !~ '^\d{10}$' then raise exception 'Enter a valid 10-digit mobile number'; end if;
  if coalesce(p_details->>'block', '') not in ('A', 'B') then raise exception 'Choose Block A or B'; end if;
  if v_room !~ '^\d{3,4}$' then raise exception 'Enter a valid room number'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Empty order'; end if;
  select count(*), count(distinct e->>'id') into v_n, v_ids from jsonb_array_elements(p_items) e;
  if v_n <> v_ids then raise exception 'Duplicate items'; end if;
  if v_section = 'rice' then
    select open_t, close_t into v_open, v_close from public.shift_config where id = 1;
    if v_open is null or v_close is null or (case when v_close > v_open then v_t >= v_open and v_t < v_close else v_t >= v_open or v_t < v_close end) is not true then raise exception 'Booking is closed'; end if;
  end if;
  v_n := 0;
  for r in select m.id, m.name, m.price, m.stock, m.is_available, (e->>'qty')::int as qty
    from jsonb_array_elements(p_items) e join public.menu_items m on m.id = (e->>'id')::uuid and m.business = 'food' and m.section = v_section for update of m loop
    if not r.is_available or r.qty < 1 or r.qty > 99 or (r.stock is not null and r.stock < r.qty) then raise exception 'Item unavailable: %', r.name; end if;
    v_sub := v_sub + (case when v_section = 'maggie' and not v_add_veg then greatest(0, r.price - 10) else r.price end) * r.qty;
    v_n := v_n + 1; v_item_count := v_item_count + r.qty;
  end loop;
  if v_n <> jsonb_array_length(p_items) then raise exception 'Item no longer on the menu'; end if;
  if p_challenge is not null then
    select * into c from public.game_challenges where id = p_challenge and user_id = auth.uid() and section = v_section and not used and hit is not null for update;
  else
    select * into c from public.game_challenges where user_id = auth.uid() and section = v_section and not used and hit is not null order by issued_at desc, id desc limit 1 for update;
  end if;
  if found then v_disc := public.section_game_discount(c.accuracy, v_item_count, v_sub); v_challenge := c.id; update public.game_challenges set used = true where id = c.id; end if;
  insert into public.orders(user_id, customer_name, phone, block, floor, room, subtotal, discount, total, shift, idempotency_key, game_challenge_id, business, section)
    values (auth.uid(), left(trim(p_details->>'name'), 80), p_details->>'phone', p_details->>'block', v_room::int / 100, v_room, v_sub, v_disc, v_sub-v_disc, v_shift, p_key, v_challenge, 'food', v_section) returning id into v_order;
  insert into public.order_items(order_id, menu_item_id, item_name, quantity, unit_price)
    select v_order, m.id, m.name, (e->>'qty')::int, case when v_section = 'maggie' and not v_add_veg then greatest(0, m.price - 10) else m.price end
    from jsonb_array_elements(p_items) e join public.menu_items m on m.id = (e->>'id')::uuid and m.business = 'food' and m.section = v_section;
  update public.menu_items m set stock = stock - (e->>'qty')::int from jsonb_array_elements(p_items) e where m.id = (e->>'id')::uuid and m.business = 'food' and m.section = v_section and m.stock is not null;
  update public.profiles set full_name = left(trim(p_details->>'name'), 80), phone = p_details->>'phone', block = p_details->>'block', floor = v_room::int / 100, room = v_room where id = auth.uid();
  return v_order;
end;
$$;
revoke all on function public.place_order(uuid, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.place_order(uuid, jsonb, jsonb, uuid) to authenticated;
