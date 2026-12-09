-- =====================================================================================
-- YOMATO · (1) live reviews for students  (2) reliable background order alerts for the APK
-- PREPARED FOR REVIEW — run it yourself in the Supabase SQL editor, once, AFTER
-- 20261209120000_ledger_reviews_promotions_versions.sql and 20261209180000_admin_reviews.sql.
-- Safe to re-run. Deletes nothing.
-- =====================================================================================
do $$ begin
  if to_regclass('public.earnings_ledger') is null then
    raise exception 'Run 20261209120000_ledger_reviews_promotions_versions.sql first';
  end if;
end $$;

-- ---------- 1. live reviews: today's reviews (Asia/Kolkata), newest first ----------
create or replace function public.get_today_reviews()
returns table(review_id uuid, rating smallint, improvement text, item_names text, created_at timestamptz,
              review_date date, reviewer text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.improvement, coalesce(r.item_names, 'Your order'), r.created_at,
         (r.created_at at time zone 'Asia/Kolkata')::date, 'Anonymous student'
    from public.order_reviews r
   where auth.uid() is not null
     and (r.created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date
   order by r.created_at desc
   limit 100;
$$;
revoke all on function public.get_today_reviews() from public, anon;
grant execute on function public.get_today_reviews() to authenticated;

-- ---------- 2. device alerts ----------
-- Why: while the APK is in the background Android freezes the web page, so alerts that depend on the
-- page checking for orders never fire. The Android foreground service now checks by itself. It cannot
-- use the app's login (that lives in the frozen page), so each signed-in admin / delivery device gets a
-- random alert token. Only a hash of it is stored. The token can do one thing: read "new order" summaries.
create table if not exists public.device_alert_tokens (
  token_hash text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen  timestamptz
);
alter table public.device_alert_tokens enable row level security;
revoke all on public.device_alert_tokens from public, anon, authenticated;   -- no direct access at all

create or replace function public.register_alert_device()
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null or public.my_role() not in ('admin', 'delivery') then raise exception 'Not allowed'; end if;
  insert into public.device_alert_tokens(token_hash, user_id) values (encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid());
  -- keep the table small: forget this account's tokens that have not polled for 30 days
  delete from public.device_alert_tokens where user_id = auth.uid() and coalesce(last_seen, created_at) < now() - interval '30 days';
  return v_token;
end;
$$;
revoke all on function public.register_alert_device() from public, anon;
grant execute on function public.register_alert_device() to authenticated;

create or replace function public.revoke_alert_device(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.device_alert_tokens where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'utf8')), 'hex');
$$;
revoke all on function public.revoke_alert_device(text) from public;
grant execute on function public.revoke_alert_device(text) to anon, authenticated;

-- Called by the Android service. p_since = null → just returns the server clock (start of watching).
-- Admin: every new order. Delivery: new orders of the section(s) the account manages.
create or replace function public.poll_alerts(p_token text, p_since timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_role text; v_scope text; v_orders jsonb := '[]'::jsonb;
begin
  select t.user_id into v_user from public.device_alert_tokens t
   where t.token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'utf8')), 'hex');
  if v_user is null then raise exception 'invalid alert token'; end if;
  select p.role::text, p.delivery_scope into v_role, v_scope from public.profiles p where p.id = v_user;
  if v_role not in ('admin', 'delivery') then raise exception 'invalid alert token'; end if;
  update public.device_alert_tokens set last_seen = now() where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');

  if p_since is not null then
    select coalesce(jsonb_agg(x order by x.created_at), '[]'::jsonb) into v_orders from (
      select o.id, coalesce(o.section, 'rice') as section, o.room, o.created_at,
             (select string_agg(i.quantity || ' × ' || i.item_name, ', ' order by i.item_name) from public.order_items i where i.order_id = o.id) as summary
        from public.orders o
       where o.created_at > p_since
         and o.status::text not in ('Delivered', 'Cancelled')
         and (v_role = 'admin' or coalesce(v_scope, 'food') = case when coalesce(o.section, 'rice') = 'rice' then 'food' else o.section end)
       order by o.created_at
       limit 20
    ) x;
  end if;
  -- 15 s overlap on the cursor; the app de-duplicates by order id
  return jsonb_build_object('now', clock_timestamp() - interval '15 seconds', 'orders', v_orders);
end;
$$;
revoke all on function public.poll_alerts(text, timestamptz) from public;
grant execute on function public.poll_alerts(text, timestamptz) to anon, authenticated;
