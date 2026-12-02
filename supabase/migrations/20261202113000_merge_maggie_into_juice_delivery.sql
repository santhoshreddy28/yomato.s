-- Juice/Bakery delivery now manages both the juices and Maggie sections.
create or replace function public.delivery_section_allowed(p_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() = 'admin'
    or (
      public.my_role() = 'delivery'
      and (
        (coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'food' and p_section = 'rice')
        or (coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'juices' and p_section in ('juices','maggie'))
      )
    );
$$;
revoke all on function public.delivery_section_allowed(text) from public, anon;
grant execute on function public.delivery_section_allowed(text) to authenticated;

create or replace function public.set_food_order_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  role_ text := public.my_role();
  scope_ text;
  order_section text;
begin
  if role_ is null or role_ not in ('admin', 'delivery') then raise exception 'Not allowed'; end if;
  if p_status not in ('Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Cancelled') then raise exception 'Unsupported order status'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;

  if role_ = 'delivery' then
    scope_ := coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food');
    order_section := coalesce(o.section, 'rice');
    if (scope_ = 'food' and order_section <> 'rice')
       or (scope_ = 'juices' and order_section not in ('juices','maggie')) then
      raise exception 'This account is assigned to another delivery portal';
    end if;
  end if;

  if o.status in ('Cancelled', 'Delivered') then raise exception '% orders are final', o.status; end if;
  if role_ = 'delivery' and not (
    (o.status = 'Placed' and p_status = 'Accepted') or
    (o.status = 'Accepted' and p_status = 'Preparing') or
    (o.status = 'Preparing' and p_status = 'Ready for pickup') or
    (o.status = 'Ready for pickup' and p_status = 'Out for delivery')
  ) then raise exception 'Order must follow the delivery workflow'; end if;
  update public.orders set status = p_status, business = 'food' where id = p_id;
end;
$$;
revoke all on function public.set_food_order_status(uuid, text) from public, anon;
grant execute on function public.set_food_order_status(uuid, text) to authenticated;
