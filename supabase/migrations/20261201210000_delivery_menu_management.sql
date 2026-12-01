-- Let each category delivery account manage the menu for its own section.
-- Admin retains unrestricted access; delivery accounts stay scoped.
alter table public.profiles add column if not exists delivery_scope text;
alter table public.profiles drop constraint if exists profiles_delivery_scope_check;
alter table public.profiles add constraint profiles_delivery_scope_check
  check (delivery_scope is null or delivery_scope in ('food', 'juices', 'maggie'));

update public.profiles p set delivery_scope = 'juices'
from auth.users u where u.id = p.id and lower(u.email) = 'delivery1@yomato.in';
update public.profiles p set delivery_scope = 'maggie'
from auth.users u where u.id = p.id and lower(u.email) = 'delivery2@yomato.in';
update public.profiles p set delivery_scope = 'food'
from auth.users u where u.id = p.id and lower(u.email) = 'delivery@yomato.in';

create or replace function public.delivery_section_allowed(p_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() = 'admin'
    or (
      public.my_role() = 'delivery'
      and coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') =
        case when p_section = 'rice' then 'food' else p_section end
    );
$$;
revoke all on function public.delivery_section_allowed(text) from public, anon;
grant execute on function public.delivery_section_allowed(text) to authenticated;

drop policy if exists menu_admin_insert on public.menu_items;
drop policy if exists menu_admin_update on public.menu_items;
drop policy if exists menu_admin_delete on public.menu_items;

create policy menu_staff_insert on public.menu_items for insert to authenticated
with check (
  (public.my_role() = 'admin' and (business = public.my_business() or public.my_business() = 'both'))
  or (public.my_role() = 'delivery' and business = 'food' and public.delivery_section_allowed(section))
);

create policy menu_staff_update on public.menu_items for update to authenticated
using (
  (public.my_role() = 'admin' and (business = public.my_business() or public.my_business() = 'both'))
  or (public.my_role() = 'delivery' and business = 'food' and public.delivery_section_allowed(section))
)
with check (
  (public.my_role() = 'admin' and business in ('food','drinks'))
  or (public.my_role() = 'delivery' and business = 'food' and public.delivery_section_allowed(section))
);

create policy menu_staff_delete on public.menu_items for delete to authenticated
using (
  (public.my_role() = 'admin' and (business = public.my_business() or public.my_business() = 'both'))
  or (public.my_role() = 'delivery' and business = 'food' and public.delivery_section_allowed(section))
);

create or replace function public.set_section_item_available(p_id uuid, p_available boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_section text; v_role text := public.my_role();
begin
  if auth.uid() is null or v_role not in ('admin', 'delivery') then raise exception 'Not allowed'; end if;
  select section into v_section from public.menu_items where id = p_id and business = 'food';
  if v_section is null then raise exception 'Menu item not found'; end if;
  if v_role = 'delivery' and not public.delivery_section_allowed(v_section) then raise exception 'This item belongs to another delivery portal'; end if;
  if v_section = 'juices' then
    update public.menu_items set is_available = coalesce(p_available, false) where id = p_id and business = 'food';
  else
    update public.menu_items set is_available = false where business = 'food' and section = v_section;
    if coalesce(p_available, false) then update public.menu_items set is_available = true where id = p_id and business = 'food'; end if;
  end if;
end;
$$;
revoke all on function public.set_section_item_available(uuid, boolean) from public, anon;
grant execute on function public.set_section_item_available(uuid, boolean) to authenticated;

create or replace function public.save_section_config(p_sections jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare x jsonb; v_role text := public.my_role(); v_section text;
begin
  if v_role not in ('admin','delivery') then raise exception 'Not allowed'; end if;
  for x in select * from jsonb_array_elements(p_sections) loop
    v_section := x->>'section';
    if v_role = 'delivery' and not public.delivery_section_allowed(v_section) then continue; end if;
    update public.section_config set position = greatest(1, (x->>'position')::integer), discount_step = greatest(0, (x->>'discount_step')::numeric), order_step = greatest(1, (x->>'order_step')::integer), enabled = coalesce((x->>'enabled')::boolean, true), updated_at = clock_timestamp() where section = v_section;
  end loop;
end;
$$;
revoke all on function public.save_section_config(jsonb) from public, anon;
grant execute on function public.save_section_config(jsonb) to authenticated;
