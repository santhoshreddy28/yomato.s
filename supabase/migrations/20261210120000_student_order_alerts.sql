-- Student order-update alerts for the Android app.
-- While the APK is in the background Android freezes the web page, so students never saw "accepted /
-- out for delivery / delivered". The app's foreground service now checks the student's own recent orders
-- with the same revocable alert token used by admin/delivery devices, and notifies when a status changes.
-- A token can only read id / status / section / item summary of ITS OWN user's orders from the last 3 days.
-- Run once in the Supabase SQL editor. Safe to run again.

create or replace function public.register_alert_device()
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null or public.my_role() not in ('admin', 'delivery', 'student') then raise exception 'Not allowed'; end if;
  insert into public.device_alert_tokens(token_hash, user_id) values (encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid());
  delete from public.device_alert_tokens where user_id = auth.uid() and coalesce(last_seen, created_at) < now() - interval '30 days';
  return v_token;
end;
$$;
revoke all on function public.register_alert_device() from public, anon;
grant execute on function public.register_alert_device() to authenticated;

create or replace function public.poll_alerts(p_token text, p_since timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_role text; v_scope text; v_orders jsonb := '[]'::jsonb; v_mine jsonb := '[]'::jsonb;
begin
  select t.user_id into v_user from public.device_alert_tokens t
   where t.token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'utf8')), 'hex');
  if v_user is null then raise exception 'invalid alert token'; end if;
  select p.role::text, p.delivery_scope into v_role, v_scope from public.profiles p where p.id = v_user;
  if v_role not in ('admin', 'delivery', 'student') then raise exception 'invalid alert token'; end if;
  update public.device_alert_tokens set last_seen = now() where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');

  if v_role = 'student' then
    select coalesce(jsonb_agg(x order by x.created_at), '[]'::jsonb) into v_mine from (
      select o.id, o.status::text as status, coalesce(o.section, 'rice') as section, o.created_at,
             (select string_agg(i.quantity || ' × ' || i.item_name, ', ' order by i.item_name) from public.order_items i where i.order_id = o.id) as summary
        from public.orders o
       where o.user_id = v_user and o.created_at > now() - interval '3 days'
       order by o.created_at desc limit 20
    ) x;
  elsif p_since is not null then
    select coalesce(jsonb_agg(x order by x.created_at), '[]'::jsonb) into v_orders from (
      select o.id, coalesce(o.section, 'rice') as section, o.room, o.created_at,
             (select string_agg(i.quantity || ' × ' || i.item_name, ', ' order by i.item_name) from public.order_items i where i.order_id = o.id) as summary
        from public.orders o
       where o.created_at > p_since
         and o.status::text not in ('Delivered', 'Cancelled')
         and (v_role = 'admin' or (coalesce(o.section, 'rice') <> 'store'
              and coalesce(v_scope, 'food') = case when coalesce(o.section, 'rice') = 'rice' then 'food' else o.section end))
       order by o.created_at
       limit 20
    ) x;
  end if;
  return jsonb_build_object('now', clock_timestamp() - interval '15 seconds', 'orders', v_orders, 'mine', v_mine);
end;
$$;
revoke all on function public.poll_alerts(text, timestamptz) from public;
grant execute on function public.poll_alerts(text, timestamptz) to anon, authenticated;
