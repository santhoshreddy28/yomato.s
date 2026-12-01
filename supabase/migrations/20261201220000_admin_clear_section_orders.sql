-- Admin-only daily/history reset for one student-facing section.
create table if not exists public.section_profit_totals (
  section text primary key check (section in ('rice','maggie','juices')),
  delivered_items bigint not null default 0,
  subtotal numeric not null default 0,
  game_discount numeric not null default 0,
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.section_profit_totals enable row level security;
drop policy if exists section_profit_totals_staff_read on public.section_profit_totals;
create policy section_profit_totals_staff_read on public.section_profit_totals
for select to authenticated using (public.my_role() in ('admin','delivery'));

create or replace function public.get_profit_totals()
returns setof public.section_profit_totals language sql stable security definer set search_path = '' as $$
  select * from public.section_profit_totals
  where public.my_role() = 'admin'
     or (public.my_role() = 'delivery' and section = case when coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'food' then 'rice' else (select delivery_scope from public.profiles where id = auth.uid()) end)
  order by section;
$$;
revoke all on function public.get_profit_totals() from public, anon;
grant execute on function public.get_profit_totals() to authenticated;

create or replace function public.clear_section_orders(p_section text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_count integer := 0; v_items bigint := 0; v_sales numeric := 0; v_discount numeric := 0;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_ids
  from public.orders where section = p_section;
  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 then return jsonb_build_object('deleted', 0, 'section', p_section); end if;

  select coalesce((select sum(quantity) from public.order_items where order_id = any(v_ids)), 0),
    coalesce(sum(subtotal), 0), coalesce(sum(discount), 0)
  into v_items, v_sales, v_discount
  from public.orders where id = any(v_ids);
  insert into public.section_profit_totals(section, delivered_items, subtotal, game_discount, updated_at)
  values (p_section, v_items, v_sales, v_discount, clock_timestamp())
  on conflict (section) do update set delivered_items = public.section_profit_totals.delivered_items + excluded.delivered_items,
    subtotal = public.section_profit_totals.subtotal + excluded.subtotal,
    game_discount = public.section_profit_totals.game_discount + excluded.game_discount,
    updated_at = clock_timestamp();

  if to_regclass('public.order_reviews') is not null then
    execute 'delete from public.order_reviews where order_id = any($1)' using v_ids;
  end if;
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
