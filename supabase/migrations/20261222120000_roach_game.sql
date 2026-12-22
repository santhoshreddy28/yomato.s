-- "Smash the roach" game: the discount depends on which swing (1..5) killed the roach.
-- swing 1 = full (accuracy 1.0 → ₹10 per item), 2 = 0.8, 3 = 0.6, 4 = 0.4, 5 = 0.2, never = 0.
-- place_order keeps using section_game_discount(accuracy, items, subtotal), so the amounts stay server-calculated.
create or replace function public.submit_roach_game(p_id uuid, p_hit boolean, p_attempt integer, p_played_ms integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.game_challenges; v_acc numeric := 0; v_hit boolean := coalesce(p_hit, false);
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select * into c from public.game_challenges where id = p_id and user_id = auth.uid()
    and not used and hit is null and now() <= expires_at for update;
  if not found then return jsonb_build_object('hit', null, 'bullseye', false, 'accuracy', 0, 'arrows', 0); end if;
  if p_attempt is null or p_attempt < 1 or p_attempt > 5 or p_played_ms is null or p_played_ms < p_attempt * 300 or p_played_ms > 60000 then
    raise exception 'Invalid game result';
  end if;
  if v_hit then v_acc := case p_attempt when 1 then 1 when 2 then 0.8 when 3 then 0.6 when 4 then 0.4 else 0.2 end; end if;
  update public.game_challenges set hit = v_hit, arrows_used = p_attempt, played_ms = p_played_ms,
    accuracy = v_acc, arrow_rewards = array[]::numeric[], reward_amount = round(least(coalesce(c.max_discount, 10), 10) * v_acc), used = false where id = p_id;
  return jsonb_build_object('hit', v_hit, 'bullseye', v_hit and p_attempt = 1, 'accuracy', v_acc, 'arrows', p_attempt,
    'arrow_rewards', '[]'::jsonb, 'reward_amount', round(least(coalesce(c.max_discount, 10), 10) * v_acc));
end;
$$;
revoke all on function public.submit_roach_game(uuid, boolean, integer, integer) from public, anon;
grant execute on function public.submit_roach_game(uuid, boolean, integer, integer) to authenticated;
