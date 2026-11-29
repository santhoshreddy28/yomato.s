-- Add section-aware menus while keeping the existing Food service and portals.
alter table public.menu_items add column if not exists section text not null default 'rice';
alter table public.orders add column if not exists section text not null default 'rice';

update public.menu_items set section = 'juices' where business = 'drinks';
update public.menu_items set business = 'food' where business = 'drinks';
update public.menu_items set section = 'rice' where section is null or section = '';

insert into public.menu_items (name, description, price, stock, daily_stock_limit, is_available, business, section)
select x.name, x.description, x.price, null, null, false, 'food', 'maggie'
from (values
  ('Masala Maggie', 'Classic masala noodles with vegetables', 40),
  ('Cheese Maggie', 'Creamy noodles finished with cheese', 50),
  ('Peri Peri Maggie', 'Spicy peri peri noodles with fresh herbs', 45)
) as x(name, description, price)
where not exists (select 1 from public.menu_items m where lower(m.name) = lower(x.name));

create table if not exists public.section_config (
  section text primary key check (section in ('rice','maggie','juices')),
  position smallint not null default 1,
  discount_step numeric not null default 10 check (discount_step >= 0),
  order_step integer not null default 10 check (order_step > 0),
  enabled boolean not null default true,
  updated_at timestamptz not null default clock_timestamp()
);
insert into public.section_config(section, position) values ('rice', 1), ('maggie', 2), ('juices', 3)
on conflict (section) do nothing;

update public.orders o
set section = coalesce((select min(m.section) from public.order_items i join public.menu_items m on m.id = i.menu_item_id where i.order_id = o.id), 'rice');

create or replace function public.sync_order_section()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_section text; v_count integer; v_step numeric; v_order_step integer; v_bonus numeric;
begin
  select case when count(distinct m.section) = 1 then min(m.section) else 'mixed' end
    into v_section
  from public.order_items i join public.menu_items m on m.id = i.menu_item_id
  where i.order_id = new.order_id;
  update public.orders set section = coalesce(v_section, 'rice') where id = new.order_id;
  if v_section in ('rice','maggie','juices') then
    select count(*) into v_count from public.orders where section = v_section and id <> new.order_id and status <> 'Cancelled';
    select discount_step, order_step into v_step, v_order_step from public.section_config where section = v_section;
    v_bonus := floor(coalesce(v_count, 0)::numeric / greatest(coalesce(v_order_step, 10), 1)) * coalesce(v_step, 10);
    update public.orders set discount = least(subtotal, coalesce(discount, 0) + v_bonus), total = greatest(0, subtotal - least(subtotal, coalesce(discount, 0) + v_bonus)) where id = new.order_id;
  end if;
  return new;
end;
$$;
drop trigger if exists sync_order_section on public.order_items;
create trigger sync_order_section after insert on public.order_items for each row execute function public.sync_order_section();

create or replace function public.set_today_meal(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_section text;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  select section into v_section from public.menu_items where id = p_id and business = 'food';
  if p_id is not null and v_section is null then raise exception 'Menu item not found'; end if;
  update public.menu_items set is_available = false where business = 'food' and (v_section is null or section = v_section);
  if p_id is not null then update public.menu_items set is_available = true where id = p_id and business = 'food'; end if;
end;
$$;
revoke all on function public.set_today_meal(uuid) from public, anon;
grant execute on function public.set_today_meal(uuid) to authenticated;

create or replace function public.get_section_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(s) order by s.position), '[]'::jsonb) from public.section_config s where s.enabled;
$$;
revoke all on function public.get_section_config() from public, anon;
grant execute on function public.get_section_config() to authenticated;

create or replace function public.save_section_config(p_sections jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare x jsonb; v_role text := public.my_role();
begin
  if v_role <> 'admin' then raise exception 'Not allowed'; end if;
  for x in select * from jsonb_array_elements(p_sections) loop
    update public.section_config set position = greatest(1, (x->>'position')::integer), discount_step = greatest(0, (x->>'discount_step')::numeric), order_step = greatest(1, (x->>'order_step')::integer), enabled = coalesce((x->>'enabled')::boolean, true), updated_at = clock_timestamp() where section = x->>'section';
  end loop;
end;
$$;
revoke all on function public.save_section_config(jsonb) from public, anon;
grant execute on function public.save_section_config(jsonb) to authenticated;
