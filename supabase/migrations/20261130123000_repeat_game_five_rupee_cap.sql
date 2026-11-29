-- Students may play before every order. A successful score is applied to the
-- current cart at ₹5 per item, with an absolute backend cap of ₹25.
create or replace function public.section_game_discount(p_accuracy numeric, p_item_count integer, p_subtotal numeric)
returns numeric language sql immutable as $$
  select least(greatest(coalesce(p_subtotal, 0), 0), greatest(coalesce(p_item_count, 0), 0) * 5,
    25, round(greatest(coalesce(p_item_count, 0), 0) * 5 * greatest(0, least(coalesce(p_accuracy, 0), 1))))
$$;

create or replace function public.get_game_config(p_section text default 'rice')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.game_config; v_day date := (now() at time zone 'Asia/Kolkata')::date; v_section text := coalesce(p_section, 'rice');
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if v_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;
  select * into c from public.game_config where id = 1;
  return jsonb_build_object('enabled', c.enabled, 'maxDiscount', 25, 'targetSpeed', c.target_speed,
    'cycleId', c.cycle_id::text || ':' || v_day::text || ':' || v_section, 'played', false);
end;
$$;

create or replace function public.start_game(p_section text default 'rice')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.game_config; v_day date := (clock_timestamp() at time zone 'Asia/Kolkata')::date;
  v_id uuid; v_section text := coalesce(p_section, 'rice');
begin
  if auth.uid() is null or public.my_role() <> 'student' then raise exception 'Not allowed'; end if;
  if v_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;
  select * into c from public.game_config where id = 1 for update;
  if not c.enabled then raise exception 'The game is temporarily unavailable'; end if;
  insert into public.game_challenges(user_id, target_speed, discount_limit, cycle_id, cycle_date, section)
    values (auth.uid(), c.target_speed, 25, c.cycle_id, v_day, v_section) returning id into v_id;
  return jsonb_build_object('id', v_id, 'target_speed', c.target_speed, 'min_discount', 0, 'max_discount', 25, 'cycle_id', c.cycle_id, 'section', v_section);
end;
$$;

-- Keep the latest place_order implementation, but ensure the helper used by it
-- is the ₹5-per-item/₹25-cap rule above.
