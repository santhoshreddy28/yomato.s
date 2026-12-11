-- Students see ALL recent reviews (newest first), not only today's. Names stay anonymous.
create or replace function public.get_all_reviews()
returns table(review_id uuid, rating smallint, improvement text, item_names text, created_at timestamptz,
              review_date date, reviewer text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.improvement, coalesce(r.item_names, 'Your order'), r.created_at,
         (r.created_at at time zone 'Asia/Kolkata')::date, 'Anonymous student'
    from public.order_reviews r
   where auth.uid() is not null and public.get_reviews_enabled()
   order by r.created_at desc
   limit 200;
$$;
revoke all on function public.get_all_reviews() from public, anon;
grant execute on function public.get_all_reviews() to authenticated;
