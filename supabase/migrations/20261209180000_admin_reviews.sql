-- =====================================================================================
-- YOMATO · admin review controls (add / delete / delete-all)
-- PREPARED FOR REVIEW — run it yourself in the Supabase SQL editor, once, AFTER
-- 20261209120000_ledger_reviews_promotions_versions.sql. Safe to re-run. Deletes nothing.
--
-- Reviews live in public.order_reviews and (since the previous migration) are no longer
-- removed when "Clear past order records" deletes orders. Only the functions below delete reviews.
-- =====================================================================================
do $$ begin
  if to_regclass('public.earnings_ledger') is null then
    raise exception 'Run 20261209120000_ledger_reviews_promotions_versions.sql first';
  end if;
end $$;

alter table public.order_reviews add column if not exists added_by_admin boolean not null default false;

-- every review, newest first (admin only)
create or replace function public.admin_list_reviews()
returns table(review_id uuid, rating smallint, improvement text, item_names text, created_at timestamptz, added_by_admin boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.improvement, coalesce(r.item_names, ''), r.created_at, r.added_by_admin
    from public.order_reviews r
   where public.my_role() = 'admin'
   order by r.created_at desc
   limit 1000;
$$;
revoke all on function public.admin_list_reviews() from public, anon;
grant execute on function public.admin_list_reviews() to authenticated;

-- add a review (shown to students like any other; p_at lets you date it, e.g. yesterday)
create or replace function public.admin_add_review(p_item text, p_rating smallint, p_text text, p_at timestamptz default now())
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'Rating must be a whole number from 1 to 5'; end if;
  if length(trim(coalesce(p_item, ''))) = 0 then raise exception 'Enter the food item'; end if;
  insert into public.order_reviews(order_id, user_id, rating, improvement, item_names, added_by_admin, created_at)
  values (null, auth.uid(), p_rating, left(coalesce(p_text, ''), 500), left(trim(p_item), 80), true, coalesce(p_at, now()))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.admin_add_review(text, smallint, text, timestamptz) from public, anon;
grant execute on function public.admin_add_review(text, smallint, text, timestamptz) to authenticated;

create or replace function public.admin_delete_review(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  delete from public.order_reviews where id = p_id;
end;
$$;
revoke all on function public.admin_delete_review(uuid) from public, anon;
grant execute on function public.admin_delete_review(uuid) to authenticated;

-- the ONLY bulk delete for reviews (separate from clearing order records)
create or replace function public.admin_clear_reviews()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  delete from public.order_reviews where true;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.admin_clear_reviews() from public, anon;
grant execute on function public.admin_clear_reviews() to authenticated;
