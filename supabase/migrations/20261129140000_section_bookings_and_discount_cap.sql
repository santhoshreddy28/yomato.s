-- Consolidate Bakery with Juices and make section booking availability explicit.
update public.menu_items set section = 'juices' where section = 'bakery';
update public.orders set section = 'juices' where section = 'bakery';

alter table public.section_config drop constraint if exists section_config_section_check;
delete from public.section_config where section not in ('rice','maggie','juices');
alter table public.section_config add constraint section_config_section_check check (section in ('rice','maggie','juices'));
insert into public.section_config(section, position, discount_step, order_step, enabled)
values ('rice', 1, 0, 10, true), ('maggie', 2, 0, 10, false), ('juices', 3, 0, 10, false)
on conflict (section) do update set discount_step = 0, enabled = excluded.enabled;

-- Keep section assignment, but remove the previous per-order discount growth bonus.
create or replace function public.sync_order_section()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_section text;
begin
  select case when count(distinct m.section) = 1 then min(m.section) else 'mixed' end
    into v_section
  from public.order_items i join public.menu_items m on m.id = i.menu_item_id
  where i.order_id = new.order_id;
  update public.orders set section = coalesce(v_section, 'rice') where id = new.order_id;
  return new;
end;
$$;

update public.game_config set max_discount = least(max_discount, 10), min_discount = least(min_discount, least(max_discount, 10)) where id = 1;

create or replace function public.get_section_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(s) order by s.position), '[]'::jsonb) from public.section_config s;
$$;
