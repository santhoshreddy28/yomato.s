alter table public.game_config drop constraint if exists game_config_target_speed_check;
alter table public.game_config add constraint game_config_target_speed_check check (target_speed between 1 and 10);
alter table public.game_challenges drop constraint if exists game_challenges_target_speed_check;
alter table public.game_challenges add constraint game_challenges_target_speed_check check (target_speed between 1 and 10) not valid;
alter table public.game_challenges validate constraint game_challenges_target_speed_check;

create or replace function public.save_game_config(p_enabled boolean, p_min_discount numeric, p_max_discount numeric, p_target_speed numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.game_config;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_min_discount is null or p_max_discount is null or p_min_discount < 0 or p_max_discount < p_min_discount or p_min_discount <> trunc(p_min_discount) or p_max_discount <> trunc(p_max_discount) then raise exception 'Enter whole rupee amounts with maximum at least the minimum'; end if;
  if p_target_speed is null or p_target_speed < 1 or p_target_speed > 10 then raise exception 'Target speed must be between 1 and 10'; end if;
  update public.game_config set enabled = coalesce(p_enabled, false), min_discount = p_min_discount, max_discount = p_max_discount, target_speed = p_target_speed, updated_at = now() where id = 1 returning * into c;
  return jsonb_build_object('enabled', c.enabled, 'minDiscount', c.min_discount, 'maxDiscount', c.max_discount, 'targetSpeed', c.target_speed);
end;
$$;
revoke all on function public.save_game_config(boolean, numeric, numeric, numeric) from public, anon;
grant execute on function public.save_game_config(boolean, numeric, numeric, numeric) to authenticated;
