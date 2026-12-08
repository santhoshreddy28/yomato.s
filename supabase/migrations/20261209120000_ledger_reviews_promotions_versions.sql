-- =====================================================================================
-- YOMATO  ·  earnings ledger, review fixes, promotions, app-version gate
-- PREPARED FOR REVIEW. Not executed against any database by the author.
--
-- Safe to re-run (idempotent). Nothing here deletes orders, reviews, earnings or users.
-- Run it once in the Supabase SQL editor (Dashboard > SQL > New query) AFTER reviewing it.
-- It supersedes 20261207120000_order_split_admin10_delivery5.sql (that file can be skipped;
-- if it was already run, this script is still fine to run).
--
-- Sections
--   1. Earnings ledger (permanent, append-only) + split function + trigger + backfill
--   2. clear_section_orders  (no longer touches earnings, no longer deletes reviews)
--   3. Reviews  (snapshot columns, FK that survives clearing, edit-safe RPC, yesterday RPC)
--   4. Menu     (order history survives deleting a menu item)
--   5. Promotions
--   6. App version config (forced / optional APK update)
-- =====================================================================================


-- =====================================================================================
-- 1. EARNINGS LEDGER
-- =====================================================================================
-- Why: totals used to be rebuilt from live `orders` rows plus a hand-maintained
-- `section_profit_totals` table that was only topped up when an admin pressed "clear".
-- Anything the clear step missed, double counted, or that the viewer was not allowed to
-- read changed the total. The ledger is written once, at the moment an order is Delivered,
-- in its own table that has NO foreign key to orders, so deleting orders cannot touch it.

-- Legacy archive table: make sure the columns used below exist even if the previous
-- migration was never run.
alter table public.section_profit_totals
  add column if not exists delivered_orders bigint  not null default 0,
  add column if not exists admin_share      numeric not null default 0,
  add column if not exists delivery_fee     numeric not null default 0,
  add column if not exists rider_share      numeric not null default 0;

create table if not exists public.earnings_ledger (
  id           bigint generated always as identity primary key,
  order_id     uuid,                      -- deliberately NOT a foreign key
  event_no     integer not null default 1,-- 1 = first delivery, 2 = re-delivery after a reversal, ...
  kind         text    not null check (kind in ('delivery','reversal','legacy_archive')),
  section      text    not null,
  order_count  integer not null default 0,-- +1 delivery, -1 reversal, n for a legacy archive row
  items_qty    integer not null default 0,
  paid         numeric not null default 0,-- what the student paid (orders.total)
  subtotal     numeric not null default 0,
  game_discount numeric not null default 0,
  admin_share  numeric not null default 0,
  delivery_fee numeric not null default 0,
  rider_share  numeric not null default 0,
  note         text,
  recorded_at  timestamptz not null default now(),
  unique (order_id, event_no)
);
create index if not exists earnings_ledger_section_idx on public.earnings_ledger(section);
create unique index if not exists earnings_ledger_one_legacy_per_section
  on public.earnings_ledger(section) where kind = 'legacy_archive';

alter table public.earnings_ledger enable row level security;
-- No policies on purpose: nobody reads or writes the table directly. Reads go through
-- get_earnings_summary(); writes only happen inside the trigger below.
revoke all on public.earnings_ledger from public, anon, authenticated;

-- Append-only: history can never be edited or removed from the API.
create or replace function public.earnings_ledger_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'earnings_ledger is append-only';
end;
$$;
drop trigger if exists earnings_ledger_no_change on public.earnings_ledger;
create trigger earnings_ledger_no_change before update or delete on public.earnings_ledger
  for each row execute function public.earnings_ledger_immutable();

-- THE ONE PLACE THE SPLIT RULE LIVES.
--   admin    = ₹10 per delivered order, minus the student's game discount (never below 0)
--   delivery = ₹5 delivery fee per order (paid to the delivery person, kept as its own line)
--   rider    = what the student paid, minus admin share, minus the ₹5 fee (never below 0)
-- To change the rule later, edit this function and run the "recompute" statement at the
-- bottom of this file; the raw facts (paid / discount) are stored in the ledger.
create or replace function public.earnings_split(p_paid numeric, p_discount numeric,
  out admin_share numeric, out delivery_fee numeric, out rider_share numeric)
language sql immutable as $$
  select greatest(0, 10 - coalesce(p_discount, 0)),
         5::numeric,
         greatest(0, coalesce(p_paid, 0) - greatest(0, 10 - coalesce(p_discount, 0)) - 5);
$$;

-- Writes ledger rows when an order becomes Delivered / stops being Delivered.
-- Idempotent: the net count of delivery vs reversal rows for an order decides what to do,
-- so a repeated status update can never create a duplicate earning.
create or replace function public.record_order_earnings()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_net integer; v_next integer; v_last public.earnings_ledger%rowtype; s record; v_items integer;
begin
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
    -- delivered order cancelled / refunded / re-opened: add a negative entry that cancels the earning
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
drop trigger if exists orders_record_earnings on public.orders;
create trigger orders_record_earnings after insert or update of status on public.orders
  for each row execute function public.record_order_earnings();

-- ---- backfill (reconciliation of existing money; never resets anything) ----
-- (a) every order that is Delivered right now and not yet in the ledger
insert into public.earnings_ledger(order_id, event_no, kind, section, order_count, items_qty, paid, subtotal,
                                   game_discount, admin_share, delivery_fee, rider_share, note)
select o.id, 1, 'delivery', coalesce(o.section, 'rice'), 1,
       coalesce((select sum(i.quantity) from public.order_items i where i.order_id = o.id), 0),
       coalesce(o.total, 0), coalesce(o.subtotal, 0), coalesce(o.discount, 0), s.admin_share, s.delivery_fee, s.rider_share,
       'backfill from existing delivered order'
  from public.orders o
  cross join lateral public.earnings_split(o.total, o.discount) s
 where o.status::text = 'Delivered'
   and not exists (select 1 from public.earnings_ledger l where l.order_id = o.id)
on conflict do nothing;

-- (b) money already archived by earlier "clear" runs (those orders no longer exist).
--     Totals recorded with the new columns are copied as-is. Older rows only have
--     items / sales / discount, so they keep the rule that was in force when they were
--     recorded: admin = ₹10 × items − discount, delivery person = sales − ₹10 × items.
insert into public.earnings_ledger(order_id, event_no, kind, section, order_count, items_qty, paid, subtotal,
                                   game_discount, admin_share, delivery_fee, rider_share, note)
select null, 1, 'legacy_archive', t.section, t.delivered_orders::integer, t.delivered_items::integer, t.subtotal, t.subtotal,
       t.game_discount,
       case when t.delivered_orders > 0 or t.admin_share > 0 or t.rider_share > 0 then t.admin_share
            else greatest(0, t.delivered_items * 10 - t.game_discount) end,
       case when t.delivered_orders > 0 or t.admin_share > 0 or t.rider_share > 0 then t.delivery_fee else 0 end,
       case when t.delivered_orders > 0 or t.admin_share > 0 or t.rider_share > 0 then t.rider_share
            else greatest(0, t.subtotal - t.delivered_items * 10) end,
       'carried over from section_profit_totals (cleared history)'
  from public.section_profit_totals t
 where not exists (select 1 from public.earnings_ledger l where l.kind = 'legacy_archive' and l.section = t.section);

-- Read API. Admin sees every section; a delivery account only the sections it manages.
create or replace function public.get_earnings_summary()
returns table(section text, delivered_orders bigint, items bigint, paid numeric, game_discount numeric,
              admin_share numeric, delivery_fee numeric, rider_share numeric)
language sql stable security definer set search_path = '' as $$
  select l.section,
         coalesce(sum(l.order_count), 0)::bigint, coalesce(sum(l.items_qty), 0)::bigint,
         coalesce(sum(l.paid), 0), coalesce(sum(l.game_discount), 0),
         coalesce(sum(l.admin_share), 0), coalesce(sum(l.delivery_fee), 0), coalesce(sum(l.rider_share), 0)
    from public.earnings_ledger l
   where public.my_role() = 'admin'
      or (public.my_role() = 'delivery' and public.delivery_section_allowed(l.section))
   group by l.section
   order by l.section;
$$;
revoke all on function public.get_earnings_summary() from public, anon;
grant execute on function public.get_earnings_summary() to authenticated;


-- =====================================================================================
-- 2. CLEARING HISTORY  (display records only)
-- =====================================================================================
-- Earnings now live in earnings_ledger, so clearing no longer has any financial effect.
-- Reviews are kept (see section 3): they no longer cascade-delete with the order.
create or replace function public.clear_section_orders(p_section text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_count integer := 0;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_section not in ('rice','maggie','juices','bakery') then raise exception 'Invalid section'; end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_ids from public.orders where section = p_section;
  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 then return jsonb_build_object('deleted', 0, 'section', p_section); end if;

  -- safety net: every Delivered order must be in the ledger before its row disappears
  insert into public.earnings_ledger(order_id, event_no, kind, section, order_count, items_qty, paid, subtotal,
                                     game_discount, admin_share, delivery_fee, rider_share, note)
  select o.id, 1, 'delivery', coalesce(o.section, 'rice'), 1,
         coalesce((select sum(i.quantity) from public.order_items i where i.order_id = o.id), 0),
         coalesce(o.total, 0), coalesce(o.subtotal, 0), coalesce(o.discount, 0), s.admin_share, s.delivery_fee, s.rider_share,
         'recorded while clearing history'
    from public.orders o cross join lateral public.earnings_split(o.total, o.discount) s
   where o.id = any(v_ids) and o.status::text = 'Delivered'
     and not exists (select 1 from public.earnings_ledger l where l.order_id = o.id)
  on conflict do nothing;

  if to_regclass('private.order_delivery_otps') is not null then
    execute 'delete from private.order_delivery_otps where order_id = any($1)' using v_ids;
  end if;
  delete from public.order_items where order_id = any(v_ids);
  delete from public.orders where id = any(v_ids);
  return jsonb_build_object('deleted', v_count, 'section', p_section);
end;
$$;
revoke all on function public.clear_section_orders(text) from public, anon;
grant execute on function public.clear_section_orders(text) to authenticated;


-- =====================================================================================
-- 3. REVIEWS
-- =====================================================================================
-- The "five stars shows one star" bug is a front-end CSS/markup bug (stars were rendered in
-- the wrong DOM order for the CSS sibling selector); the database already stored the number
-- that was submitted. The changes below add safety on top of that.
create table if not exists public.order_reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  improvement text not null default '',
  created_at timestamptz not null default now(),
  unique(order_id, user_id)
);
alter table public.order_reviews
  add column if not exists item_names text,                  -- snapshot so reviews outlive the order
  add column if not exists section text,
  add column if not exists updated_at timestamptz not null default now();
alter table public.order_reviews alter column order_id drop not null;
alter table public.order_reviews drop constraint if exists order_reviews_rating_check;
alter table public.order_reviews add constraint order_reviews_rating_check check (rating between 1 and 5);

-- Reviews must survive "clear history": replace ON DELETE CASCADE with SET NULL.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.order_reviews'::regclass and contype = 'f'
              and confrelid = 'public.orders'::regclass loop
    execute format('alter table public.order_reviews drop constraint %I', c);
  end loop;
  alter table public.order_reviews add constraint order_reviews_order_id_fkey
    foreign key (order_id) references public.orders(id) on delete set null;
end $$;

-- fill the snapshot for reviews that already exist
update public.order_reviews r
   set item_names = (select string_agg(distinct i.item_name, ', ' order by i.item_name) from public.order_items i where i.order_id = r.order_id),
       section = (select o.section from public.orders o where o.id = r.order_id)
 where r.item_names is null and r.order_id is not null;

create index if not exists order_reviews_created_idx on public.order_reviews(created_at);

-- One review per order per student; submitting again EDITS it (the star picker can be changed).
create or replace function public.submit_order_review(p_order uuid, p_rating smallint, p_improvement text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_items text; v_section text;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'Rating must be a whole number from 1 to 5'; end if;
  select o.section into v_section from public.orders o
   where o.id = p_order and o.user_id = auth.uid() and o.status::text = 'Delivered';
  if not found then raise exception 'You can review your own delivered orders only'; end if;
  select string_agg(distinct i.item_name, ', ' order by i.item_name) into v_items from public.order_items i where i.order_id = p_order;
  insert into public.order_reviews(order_id, user_id, rating, improvement, item_names, section)
  values (p_order, auth.uid(), p_rating, left(coalesce(p_improvement, ''), 500), v_items, v_section)
  on conflict (order_id, user_id) do update
    set rating = excluded.rating, improvement = excluded.improvement, updated_at = now();
end;
$$;
revoke all on function public.submit_order_review(uuid, smallint, text) from public, anon;
grant execute on function public.submit_order_review(uuid, smallint, text) to authenticated;

-- Yesterday's reviews (calendar day in Asia/Kolkata). Reviewer names are NOT exposed: the app
-- has no "show my name" privacy setting, so every review is shown as anonymous.
create or replace function public.get_yesterday_reviews()
returns table(review_id uuid, rating smallint, improvement text, item_names text, created_at timestamptz,
              review_date date, reviewer text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.improvement, coalesce(r.item_names, 'Your order'), r.created_at,
         (r.created_at at time zone 'Asia/Kolkata')::date, 'Anonymous student'
    from public.order_reviews r
   where auth.uid() is not null
     and (r.created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date - 1
   order by r.created_at desc
   limit 100;
$$;
revoke all on function public.get_yesterday_reviews() from public, anon;
grant execute on function public.get_yesterday_reviews() to authenticated;


-- =====================================================================================
-- 4. MENU
-- =====================================================================================
-- Order lines already store item_name and unit_price (historical price snapshot). Make sure
-- deleting a menu item never fails or removes past order lines: the link just becomes NULL.
do $$
declare c text;
begin
  if to_regclass('public.order_items') is not null then
    alter table public.order_items alter column menu_item_id drop not null;
    for c in select conname from pg_constraint
              where conrelid = 'public.order_items'::regclass and contype = 'f'
                and confrelid = 'public.menu_items'::regclass loop
      execute format('alter table public.order_items drop constraint %I', c);
    end loop;
    alter table public.order_items add constraint order_items_menu_item_id_fkey
      foreign key (menu_item_id) references public.menu_items(id) on delete set null;
  end if;
end $$;
create index if not exists menu_items_section_idx on public.menu_items(section);


-- =====================================================================================
-- 5. PROMOTIONS  (advertisement cards in the student app, separate from menu items)
-- =====================================================================================
create table if not exists public.promotions (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 1 and 80),
  description   text not null default '' check (char_length(description) <= 240),
  image         text,                                   -- public URL in the existing food-photos bucket
  price         numeric check (price is null or price >= 0),
  regular_price numeric check (regular_price is null or regular_price >= 0),
  cta_label     text not null default 'Order now' check (char_length(cta_label) between 1 and 24),
  cta_url       text,                                   -- optional link; empty = open the menu
  is_active     boolean not null default true,
  starts_at     timestamptz,
  ends_at       timestamptz,
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);
create index if not exists promotions_active_idx on public.promotions(is_active, ends_at);
alter table public.promotions enable row level security;
drop policy if exists promotions_read on public.promotions;
create policy promotions_read on public.promotions for select to authenticated
  using (public.my_role() = 'admin'
         or (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())));
drop policy if exists promotions_admin_write on public.promotions;
create policy promotions_admin_write on public.promotions for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
revoke all on public.promotions from anon;
grant select, insert, update, delete on public.promotions to authenticated;

create or replace function public.touch_promotion() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists promotions_touch on public.promotions;
create trigger promotions_touch before update on public.promotions for each row execute function public.touch_promotion();


-- =====================================================================================
-- 6. APP VERSION GATE (Android APK)
-- =====================================================================================
-- The APK bundles its own copy of the web app, so website changes never reach an installed APK.
-- On start the app reads this row: below min_version_code => full-screen "update required";
-- below latest_version_code (but >= min) => optional update card. Codes = Android versionCode
-- (the GitHub Actions run number of "Build Android APK"). 0 / 0 = nothing is blocked.
create table if not exists public.app_version_config (
  id smallint primary key default 1 check (id = 1),
  latest_version_code integer not null default 0,
  min_version_code integer not null default 0,
  update_url text not null default 'https://xomato.vercel.app',
  updated_at timestamptz not null default now(),
  check (min_version_code <= latest_version_code or latest_version_code = 0)
);
insert into public.app_version_config(id) values (1) on conflict (id) do nothing;
alter table public.app_version_config enable row level security;
revoke all on public.app_version_config from public, anon, authenticated;

-- readable before sign-in (the gate must work on the very first screen)
create or replace function public.get_app_version_config()
returns table(latest_version_code integer, min_version_code integer, update_url text)
language sql stable security definer set search_path = '' as $$
  select c.latest_version_code, c.min_version_code, c.update_url from public.app_version_config c where c.id = 1;
$$;
revoke all on function public.get_app_version_config() from public;
grant execute on function public.get_app_version_config() to anon, authenticated;

create or replace function public.set_app_version_config(p_latest integer, p_min integer, p_url text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_latest < 0 or p_min < 0 or p_min > p_latest then raise exception 'Minimum version cannot be higher than the latest version'; end if;
  update public.app_version_config
     set latest_version_code = p_latest, min_version_code = p_min,
         update_url = coalesce(nullif(trim(p_url), ''), update_url), updated_at = now()
   where id = 1;
end;
$$;
revoke all on function public.set_app_version_config(integer, integer, text) from public, anon;
grant execute on function public.set_app_version_config(integer, integer, text) to authenticated;


-- =====================================================================================
-- OPTIONAL CHECKS (read-only; run them yourself after the migration)
-- =====================================================================================
-- Totals per section — must be identical before and after "Clear history":
--   select * from public.get_earnings_summary();          -- as admin
--   select section, kind, sum(order_count), sum(admin_share), sum(rider_share), sum(delivery_fee)
--     from public.earnings_ledger group by section, kind order by section, kind;
-- Delivered orders missing from the ledger (should return 0 rows):
--   select o.id from public.orders o where o.status::text = 'Delivered'
--     and not exists (select 1 from public.earnings_ledger l where l.order_id = o.id);
-- Duplicate reviews per order (should return 0 rows):
--   select order_id, user_id, count(*) from public.order_reviews group by 1, 2 having count(*) > 1;
--
-- To change the split rule later: edit earnings_split() above, then recompute the stored rows
-- in ONE statement (ledger rows are append-only, so a deliberate maintenance step is needed:
--   alter table public.earnings_ledger disable trigger earnings_ledger_no_change;
--   update public.earnings_ledger l
--      set admin_share  = (public.earnings_split(l.paid, l.game_discount)).admin_share,
--          delivery_fee = (public.earnings_split(l.paid, l.game_discount)).delivery_fee,
--          rider_share  = (public.earnings_split(l.paid, l.game_discount)).rider_share
--    where l.kind = 'delivery';   -- (reversal rows must be recomputed as the negative of their delivery row)
--   alter table public.earnings_ledger enable trigger earnings_ledger_no_change;
-- )
