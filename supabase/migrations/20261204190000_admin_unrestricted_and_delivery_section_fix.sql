-- 1) Delivery section check: a "juices" rider also handles Maggie, "food" handles Snacks (rice).
--    Previously Maggie orders/items were wrongly reported as "belongs to another delivery section".
create or replace function public.delivery_section_allowed(p_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() = 'admin'
    or (
      public.my_role() = 'delivery'
      and exists (
        select 1 from public.profiles pr
        where pr.id = auth.uid()
          and case coalesce(pr.delivery_scope, 'food')
                when 'food'   then p_section in ('rice', 'food')
                when 'juices' then p_section in ('juices', 'maggie')
                when 'maggie' then p_section = 'maggie'
                else false
              end
      )
    );
$$;
revoke all on function public.delivery_section_allowed(text) from public, anon;
grant execute on function public.delivery_section_allowed(text) to authenticated;

-- 2) Admin has NO restrictions: full access to menu, orders and section/shift settings,
--    independent of the admin profile's "business" value.
drop policy if exists admin_all_menu_items on public.menu_items;
create policy admin_all_menu_items on public.menu_items for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

do $$
declare t text;
begin
  foreach t in array array['orders', 'order_items', 'section_config', 'shift_config'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists admin_all_%1$s on public.%1$I', t);
      execute format('create policy admin_all_%1$s on public.%1$I for all to authenticated using (public.my_role() = ''admin'') with check (public.my_role() = ''admin'')', t);
    end if;
  end loop;
end $$;

-- 3) Item availability: same behaviour for admin and delivery; admin is never blocked by section or business.
create or replace function public.set_section_item_available(p_id uuid, p_available boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_section text; v_role text := public.my_role();
begin
  if auth.uid() is null or v_role not in ('admin', 'delivery') then raise exception 'Not allowed'; end if;
  select section into v_section from public.menu_items where id = p_id;
  if v_section is null then raise exception 'Menu item not found'; end if;
  if v_role = 'delivery' and not public.delivery_section_allowed(v_section) then raise exception 'This item belongs to another delivery portal'; end if;
  if v_section = 'juices' or v_section = 'maggie' then
    update public.menu_items set is_available = coalesce(p_available, false) where id = p_id;
  else
    update public.menu_items set is_available = false where section = v_section;
    if coalesce(p_available, false) then update public.menu_items set is_available = true where id = p_id; end if;
  end if;
end;
$$;
revoke all on function public.set_section_item_available(uuid, boolean) from public, anon;
grant execute on function public.set_section_item_available(uuid, boolean) to authenticated;

-- 4) Riders can cancel any order in their list (no 'belongs to another section' error); admin can do anything.
create or replace function public.set_food_order_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  role_ text := public.my_role();
  r record;
begin
  if role_ is null or role_ not in ('admin', 'delivery') then raise exception 'Not allowed'; end if;
  if p_status not in ('Placed', 'Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Delivered', 'Cancelled') then
    raise exception 'Unsupported order status';
  end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = p_status then return; end if;

  if role_ = 'delivery' then
    if public.my_business() not in ('food', 'both') then raise exception 'Not allowed'; end if;
    if o.status in ('Cancelled', 'Delivered') then raise exception '% orders are final', o.status; end if;
    if p_status <> 'Cancelled' and not (
      (o.status = 'Placed' and p_status = 'Accepted') or
      (o.status = 'Accepted' and p_status = 'Preparing') or
      (o.status = 'Preparing' and p_status = 'Ready for pickup') or
      (o.status = 'Ready for pickup' and p_status = 'Out for delivery')
    ) then raise exception 'Order must follow the delivery workflow'; end if;
  end if;   -- riders may cancel any order that appears in their list; the app only lists their own section

  if p_status = 'Cancelled' then
    update public.menu_items m set stock = m.stock + i.quantity
      from public.order_items i
     where i.order_id = o.id and m.id = i.menu_item_id and m.stock is not null;
    if o.game_challenge_id is not null then
      update public.game_challenges set used = false where id = o.game_challenge_id;
    end if;
  elsif o.status = 'Cancelled' then   -- admin reopening a cancelled order: take the stock back
    for r in select m.name, m.stock, i.quantity from public.order_items i
             join public.menu_items m on m.id = i.menu_item_id where i.order_id = o.id and m.stock is not null for update of m loop
      if r.stock < r.quantity then raise exception 'Not enough stock to reopen this order: %', r.name; end if;
    end loop;
    update public.menu_items m set stock = m.stock - i.quantity
      from public.order_items i
     where i.order_id = o.id and m.id = i.menu_item_id and m.stock is not null;
    if o.game_challenge_id is not null then
      update public.game_challenges set used = true where id = o.game_challenge_id;
    end if;
  end if;

  update public.orders set status = p_status, business = 'food' where id = p_id;
  if p_status = 'Delivered' then
    update private.order_delivery_otps set verified_at = coalesce(verified_at, clock_timestamp()) where order_id = p_id;
  end if;
end;
$$;
revoke all on function public.set_food_order_status(uuid, text) from public, anon;
grant execute on function public.set_food_order_status(uuid, text) to authenticated;
