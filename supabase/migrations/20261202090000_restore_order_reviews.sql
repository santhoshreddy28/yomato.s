-- Restore the review table/RPC when the portal migration was not applied.
create table if not exists public.order_reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  improvement text not null default '',
  created_at timestamptz not null default now(),
  unique(order_id, user_id)
);

alter table public.order_reviews enable row level security;
drop policy if exists order_reviews_student_insert on public.order_reviews;
drop policy if exists order_reviews_student_read on public.order_reviews;
create policy order_reviews_student_insert on public.order_reviews
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.orders o
    where o.id = order_id and o.user_id = auth.uid() and o.status = 'Delivered'
  )
);
create policy order_reviews_student_read on public.order_reviews
for select to authenticated
using (user_id = auth.uid() or public.my_role() in ('admin', 'delivery'));

create or replace function public.submit_order_review(
  p_order uuid,
  p_rating smallint,
  p_improvement text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if p_rating < 1 or p_rating > 5 then raise exception 'Rating must be between 1 and 5'; end if;
  insert into public.order_reviews(order_id, user_id, rating, improvement)
  values (p_order, auth.uid(), p_rating, coalesce(p_improvement, ''));
end;
$$;

revoke all on function public.submit_order_review(uuid, smallint, text) from public, anon;
grant execute on function public.submit_order_review(uuid, smallint, text) to authenticated;
