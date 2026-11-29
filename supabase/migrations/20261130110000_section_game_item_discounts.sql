-- Section-specific game chances and item-based discounts.
alter table public.game_challenges add column if not exists section text not null default 'rice';
alter table public.game_challenges drop constraint if exists game_challenges_section_check;
alter table public.game_challenges add constraint game_challenges_section_check check (section in ('rice','maggie','juices'));
create index if not exists game_challenges_user_cycle_section_idx on public.game_challenges(user_id, cycle_id, cycle_date, section);

create or replace function public.section_game_discount(p_accuracy numeric, p_item_count integer, p_subtotal numeric)
returns numeric language sql immutable as $$
  select least(greatest(coalesce(p_subtotal, 0), 0), greatest(coalesce(p_item_count, 0), 0) * 10,
    30, round(greatest(coalesce(p_item_count, 0), 0) * 10 * greatest(0, least(coalesce(p_accuracy, 0), 1))))
$$;
revoke all on function public.section_game_discount(numeric, integer, numeric) from public, anon;

drop function if exists public.get_game_config();
create or replace function public.get_game_config(p_section text default 'rice')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.game_config; v_day date := (now() at time zone 'Asia/Kolkata')::date; v_section text := coalesce(p_section, 'rice');
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if v_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;
  select * into c from public.game_config where id = 1;
  return jsonb_build_object('enabled', c.enabled, 'maxDiscount', least(c.max_discount, 30), 'targetSpeed', c.target_speed,
    'cycleId', c.cycle_id::text || ':' || v_day::text || ':' || v_section,
    'played', public.my_role() = 'student' and exists (
      select 1 from public.game_challenges g where g.user_id = auth.uid() and g.cycle_id = c.cycle_id and g.cycle_date = v_day and g.section = v_section
    ) and not exists (select 1 from private.game_replay_grants r where r.user_id = auth.uid() and r.used_at is null));
end;
$$;
revoke all on function public.get_game_config(text) from public, anon;
grant execute on function public.get_game_config(text) to authenticated;

drop function if exists public.start_game();
create or replace function public.start_game(p_section text default 'rice')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.game_config; v_day date := (clock_timestamp() at time zone 'Asia/Kolkata')::date;
  v_id uuid; v_played boolean; v_grant boolean; v_section text := coalesce(p_section, 'rice');
begin
  if auth.uid() is null or public.my_role() <> 'student' then raise exception 'Not allowed'; end if;
  if v_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;
  select * into c from public.game_config where id = 1 for update;
  if not c.enabled then raise exception 'The game is temporarily unavailable'; end if;
  select exists(select 1 from public.game_challenges g where g.user_id = auth.uid() and g.cycle_id = c.cycle_id and g.cycle_date = v_day and g.section = v_section) into v_played;
  select exists(select 1 from private.game_replay_grants r where r.user_id = auth.uid() and r.used_at is null) into v_grant;
  if v_played and not v_grant then raise exception 'You have already used your game chance for this section'; end if;
  if v_grant then update private.game_replay_grants set used_at = clock_timestamp() where user_id = auth.uid() and used_at is null; end if;
  insert into public.game_challenges(user_id, target_speed, discount_limit, cycle_id, cycle_date, section)
    values (auth.uid(), c.target_speed, least(c.max_discount, 30), c.cycle_id, v_day, v_section) returning id into v_id;
  return jsonb_build_object('id', v_id, 'target_speed', c.target_speed, 'min_discount', c.min_discount, 'max_discount', least(c.max_discount, 30), 'cycle_id', c.cycle_id, 'section', v_section);
end;
$$;
revoke all on function public.start_game(text) from public, anon;
grant execute on function public.start_game(text) to authenticated;

drop function if exists public.get_my_game_reward();
create or replace function public.get_my_game_reward(p_section text default 'rice')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.game_challenges; v_section text := coalesce(p_section, 'rice');
begin
  if auth.uid() is null or public.my_role() <> 'student' then raise exception 'Not allowed'; end if;
  if v_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;
  select * into c from public.game_challenges where user_id = auth.uid() and section = v_section and not used and hit is not null
    order by issued_at desc, id desc limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', c.id, 'hit', c.hit, 'bullseye', coalesce(c.accuracy, 0) >= 1,
    'accuracy', coalesce(c.accuracy, 0), 'score_percent', round(coalesce(c.accuracy, 0) * 100), 'arrows', c.arrows_used,
    'arrow_rewards', c.arrow_rewards, 'min_discount', c.min_discount, 'max_discount', least(c.max_discount, 30), 'discount', null,
    'section', c.section);
end;
$$;
revoke all on function public.get_my_game_reward(text) from public, anon;
grant execute on function public.get_my_game_reward(text) to authenticated;

create or replace function public.place_order(p_key uuid, p_items jsonb, p_details jsonb, p_challenge uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_t time := (now() at time zone 'Asia/Kolkata')::time; v_open time; v_close time; v_section text := coalesce(p_details->>'section', 'rice');
  v_shift smallint := case when v_section = 'rice' then 1 else null end;
  v_order uuid; v_sub numeric := 0; v_disc numeric := 0; v_room text; v_n int; v_ids int; v_item_count int := 0; v_challenge uuid; r record; c public.game_challenges;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select id into v_order from public.orders where idempotency_key = p_key and user_id = auth.uid(); if found then return v_order; end if;
  if v_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;
  if not exists (select 1 from public.section_config where section = v_section and enabled) then raise exception 'This section is currently closed'; end if;
  v_room := regexp_replace(coalesce(p_details->>'room', ''), '\D', '', 'g');
  if length(trim(coalesce(p_details->>'name', ''))) < 1 then raise exception 'Enter your name'; end if;
  if coalesce(p_details->>'phone', '') !~ '^\d{10}$' then raise exception 'Enter a valid 10-digit mobile number'; end if;
  if coalesce(p_details->>'block', '') not in ('A', 'B') then raise exception 'Choose Block A or B'; end if;
  if v_room !~ '^\d{3,4}$' then raise exception 'Enter a valid room number'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Empty order'; end if;
  select count(*), count(distinct e->>'id') into v_n, v_ids from jsonb_array_elements(p_items) e; if v_n <> v_ids then raise exception 'Duplicate items'; end if;
  if v_section = 'rice' then
    select open_t, close_t into v_open, v_close from public.shift_config where id = 1;
    if v_open is null or v_close is null or v_open = v_close or (case when v_close > v_open then v_t >= v_open and v_t < v_close else v_t >= v_open or v_t < v_close end) is not true then raise exception 'Booking is closed'; end if;
  end if;
  v_n := 0;
  for r in select m.id, m.name, m.price, m.stock, m.is_available, (e->>'qty')::int as qty from jsonb_array_elements(p_items) e join public.menu_items m on m.id = (e->>'id')::uuid and m.business = 'food' and m.section = v_section for update of m loop
    if not r.is_available or r.qty < 1 or r.qty > 99 or (r.stock is not null and r.stock < r.qty) then raise exception 'Item unavailable: %', r.name; end if;
    v_sub := v_sub + r.price * r.qty; v_n := v_n + 1; v_item_count := v_item_count + r.qty;
  end loop;
  if v_n <> jsonb_array_length(p_items) then raise exception 'Item no longer on the menu'; end if;
  if p_challenge is not null then select * into c from public.game_challenges where id = p_challenge and user_id = auth.uid() and section = v_section and not used and hit is not null for update;
  else select * into c from public.game_challenges where user_id = auth.uid() and section = v_section and not used and hit is not null order by issued_at desc, id desc limit 1 for update; end if;
  if found then v_disc := public.section_game_discount(c.accuracy, v_item_count, v_sub); v_challenge := c.id; update public.game_challenges set used = true where id = c.id; end if;
  insert into public.orders(user_id, customer_name, phone, block, floor, room, subtotal, discount, total, shift, idempotency_key, game_challenge_id, business, section)
  values (auth.uid(), left(trim(p_details->>'name'), 80), p_details->>'phone', p_details->>'block', v_room::int / 100, v_room, v_sub, v_disc, v_sub-v_disc, v_shift, p_key, v_challenge, 'food', v_section) returning id into v_order;
  insert into public.order_items(order_id, menu_item_id, item_name, quantity, unit_price) select v_order, m.id, m.name, (e->>'qty')::int, m.price from jsonb_array_elements(p_items) e join public.menu_items m on m.id = (e->>'id')::uuid and m.business = 'food' and m.section = v_section;
  update public.menu_items m set stock = stock - (e->>'qty')::int from jsonb_array_elements(p_items) e where m.id = (e->>'id')::uuid and m.business = 'food' and m.section = v_section and m.stock is not null;
  update public.profiles set full_name = left(trim(p_details->>'name'), 80), phone = p_details->>'phone', block = p_details->>'block', floor = v_room::int / 100, room = v_room where id = auth.uid();
  return v_order;
end;
$$;
revoke all on function public.place_order(uuid, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.place_order(uuid, jsonb, jsonb, uuid) to authenticated;
