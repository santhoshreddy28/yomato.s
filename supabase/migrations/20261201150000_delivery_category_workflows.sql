-- Category delivery portals use the same secure staff role, but each route
-- filters its own category in the client. Allow delivery staff to move an
-- assigned order through the kitchen workflow before pickup.
create or replace function public.set_food_order_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  role_ text := public.my_role();
begin
  if role_ is null or role_ not in ('admin', 'delivery') then raise exception 'Not allowed'; end if;
  if p_status not in ('Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Cancelled') then
    raise exception 'Unsupported order status';
  end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if role_ = 'delivery' and public.my_business() not in ('food', 'both') then raise exception 'Not allowed'; end if;
  if o.status in ('Cancelled', 'Delivered') then raise exception '% orders are final', o.status; end if;
  if role_ = 'delivery' and not (
    (o.status = 'Placed' and p_status = 'Accepted') or
    (o.status = 'Accepted' and p_status = 'Preparing') or
    (o.status = 'Preparing' and p_status = 'Ready for pickup') or
    (o.status = 'Ready for pickup' and p_status = 'Out for delivery')
  ) then raise exception 'Order must follow the delivery workflow'; end if;
  if p_status = 'Cancelled' then
    if role_ <> 'admin' then raise exception 'Only admin can cancel an order'; end if;
    update public.menu_items m set stock = m.stock + i.quantity
    from public.order_items i
    where i.order_id = o.id and m.id = i.menu_item_id and m.stock is not null;
  end if;
  update public.orders set status = p_status, business = 'food' where id = p_id;
end;
$$;
revoke all on function public.set_food_order_status(uuid, text) from public, anon;
grant execute on function public.set_food_order_status(uuid, text) to authenticated;
