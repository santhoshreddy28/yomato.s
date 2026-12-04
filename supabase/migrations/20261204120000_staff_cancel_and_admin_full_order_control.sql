-- Delivery riders can cancel orders in their own section; admins can set ANY order status
-- (including Delivered without an OTP, going back a step, and reopening a cancelled order).
-- Stock and the student's one-time game reward are kept consistent on every change.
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
    if p_status = 'Cancelled' then
      if not public.delivery_section_allowed(o.section) then raise exception 'This order belongs to another delivery section'; end if;
    elsif not (
      (o.status = 'Placed' and p_status = 'Accepted') or
      (o.status = 'Accepted' and p_status = 'Preparing') or
      (o.status = 'Preparing' and p_status = 'Ready for pickup') or
      (o.status = 'Ready for pickup' and p_status = 'Out for delivery')
    ) then raise exception 'Order must follow the delivery workflow'; end if;
  end if;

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
