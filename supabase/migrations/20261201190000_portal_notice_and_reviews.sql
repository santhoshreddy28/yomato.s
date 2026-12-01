create table if not exists public.portal_notice (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  text text not null default 'Some parts of the website are being updated — you can still order your food and get it delivered to your room.',
  updated_at timestamptz not null default now()
);
insert into public.portal_notice(id) values (1) on conflict (id) do nothing;
alter table public.portal_notice enable row level security;
revoke all on public.portal_notice from public, anon, authenticated;

create or replace function public.get_portal_notice()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('enabled', enabled, 'text', text) from public.portal_notice where id = 1;
$$;
revoke all on function public.get_portal_notice() from public, anon;
grant execute on function public.get_portal_notice() to authenticated;

create or replace function public.save_portal_notice(p_enabled boolean, p_text text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n public.portal_notice;
begin
  if public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  update public.portal_notice set enabled = coalesce(p_enabled, false), text = coalesce(nullif(trim(p_text), ''), text), updated_at = now() where id = 1 returning * into n;
  return jsonb_build_object('enabled', n.enabled, 'text', n.text);
end;
$$;
revoke all on function public.save_portal_notice(boolean, text) from public, anon;
grant execute on function public.save_portal_notice(boolean, text) to authenticated;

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
create policy order_reviews_student_insert on public.order_reviews for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid() and o.status = 'Delivered'));
create policy order_reviews_student_read on public.order_reviews for select to authenticated using (user_id = auth.uid() or public.my_role() in ('admin','delivery'));
create or replace function public.submit_order_review(p_order uuid, p_rating smallint, p_improvement text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.order_reviews(order_id, user_id, rating, improvement) values (p_order, auth.uid(), p_rating, coalesce(p_improvement, ''));
end;
$$;
revoke all on function public.submit_order_review(uuid, smallint, text) from public, anon;
grant execute on function public.submit_order_review(uuid, smallint, text) to authenticated;
