-- 1) Reviews are never removed by clearing order history. They are deleted ONLY by the admin's own
--    "Delete review" / "Delete all reviews" buttons.
-- 2) An admin switch turns student reviews on or off.
-- Run once in the Supabase SQL editor. Safe to run again.

-- ---------- 1. reviews survive clearing orders ----------
alter table public.order_reviews
  add column if not exists item_names text, add column if not exists section text;
alter table public.order_reviews alter column order_id drop not null;

do $$
declare c text;
begin   -- the link to the order must be SET NULL (never CASCADE)
  for c in select conname from pg_constraint
            where conrelid = 'public.order_reviews'::regclass and contype = 'f'
              and confrelid = 'public.orders'::regclass loop
    execute format('alter table public.order_reviews drop constraint %I', c);
  end loop;
  alter table public.order_reviews add constraint order_reviews_order_id_fkey
    foreign key (order_id) references public.orders(id) on delete set null;
end $$;

-- keep the dish names on the review itself right before its order disappears
create or replace function public.snapshot_review_before_order_delete()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.order_reviews r
     set item_names = coalesce(r.item_names, (select string_agg(distinct i.item_name, ', ' order by i.item_name) from public.order_items i where i.order_id = old.id)),
         section = coalesce(r.section, old.section)
   where r.order_id = old.id;
  return old;
end;
$$;
drop trigger if exists snapshot_review_before_order_delete on public.orders;
create trigger snapshot_review_before_order_delete before delete on public.orders
  for each row execute function public.snapshot_review_before_order_delete();

-- the clear-history function never touches reviews (older copies of it deleted them)
create or replace function public.clear_section_orders(p_section text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_count integer := 0;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_section not in ('rice','maggie','juices','bakery') then raise exception 'Invalid section'; end if;
  select coalesce(array_agg(id), '{}'::uuid[]) into v_ids from public.orders where section = p_section;
  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 then return jsonb_build_object('deleted', 0, 'section', p_section); end if;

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

  -- copy the dish names / section onto each review BEFORE the items disappear
  update public.order_reviews r
     set item_names = coalesce(r.item_names, (select string_agg(distinct i.item_name, ', ' order by i.item_name) from public.order_items i where i.order_id = r.order_id)),
         section = coalesce(r.section, p_section)
   where r.order_id = any(v_ids);

  if to_regclass('private.order_delivery_otps') is not null then
    execute 'delete from private.order_delivery_otps where order_id = any($1)' using v_ids;
  end if;
  delete from public.order_items where order_id = any(v_ids);
  delete from public.orders where id = any(v_ids);   -- reviews stay: their order link just becomes empty
  return jsonb_build_object('deleted', v_count, 'section', p_section);
end;
$$;

-- hard guarantee: nothing can delete a review unless an admin review button is running
create or replace function public.guard_review_delete()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('yomato.allow_review_delete', true), '') = 'on' then return old; end if;
  -- deleting a user account removes that user's reviews along with it; everything else is refused
  if not exists (select 1 from auth.users u where u.id = old.user_id) then return old; end if;
  raise exception 'Reviews can only be deleted from the admin Reviews page';
end;
$$;
drop trigger if exists guard_review_delete on public.order_reviews;
create trigger guard_review_delete before delete on public.order_reviews
  for each row execute function public.guard_review_delete();

create or replace function public.admin_delete_review(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  perform set_config('yomato.allow_review_delete', 'on', true);
  delete from public.order_reviews where id = p_id;
end;
$$;
revoke all on function public.admin_delete_review(uuid) from public, anon;
grant execute on function public.admin_delete_review(uuid) to authenticated;

create or replace function public.admin_clear_reviews()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  perform set_config('yomato.allow_review_delete', 'on', true);
  delete from public.order_reviews where true;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.admin_clear_reviews() from public, anon;
grant execute on function public.admin_clear_reviews() to authenticated;

-- ---------- 2. reviews on / off ----------
create table if not exists public.app_flags (
  key text primary key,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.app_flags enable row level security;
revoke all on public.app_flags from public, anon, authenticated;
insert into public.app_flags(key, enabled) values ('reviews', true) on conflict (key) do nothing;

create or replace function public.get_reviews_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select enabled from public.app_flags where key = 'reviews'), true);
$$;
revoke all on function public.get_reviews_enabled() from public;
grant execute on function public.get_reviews_enabled() to anon, authenticated;

create or replace function public.set_reviews_enabled(p_on boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  insert into public.app_flags(key, enabled, updated_at) values ('reviews', coalesce(p_on, true), now())
  on conflict (key) do update set enabled = excluded.enabled, updated_at = now();
  return coalesce(p_on, true);
end;
$$;
revoke all on function public.set_reviews_enabled(boolean) from public, anon;
grant execute on function public.set_reviews_enabled(boolean) to authenticated;

-- while reviews are off, students cannot submit or edit one (reviews the admin adds are always allowed)
create or replace function public.block_reviews_when_off()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.added_by_admin, false) then return new; end if;
  if not public.get_reviews_enabled() then raise exception 'Reviews are turned off right now'; end if;
  return new;
end;
$$;
drop trigger if exists block_reviews_when_off on public.order_reviews;
create trigger block_reviews_when_off before insert or update of rating, improvement on public.order_reviews
  for each row execute function public.block_reviews_when_off();
