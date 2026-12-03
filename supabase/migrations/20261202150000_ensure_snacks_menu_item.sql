-- Ensure the renamed Snacks section always has one visible item to order.
-- Existing menu items and their order history are preserved.
update public.menu_items
set name = 'Puffed Rice',
    description = 'Spiced puffed rice with fresh herbs and savoury crunch'
where business = 'food'
  and section = 'rice'
  and lower(name) = 'pudina rice';

do $$
begin
  if not exists (
    select 1 from public.menu_items
    where business = 'food' and section = 'rice' and is_available = true
  ) then
    insert into public.menu_items
      (name, description, price, stock, daily_stock_limit, is_available, business, section)
    select 'Puffed Rice', 'Spiced puffed rice with fresh herbs and savoury crunch', 70, 20, 20, true, 'food', 'rice'
    where not exists (
      select 1 from public.menu_items
      where business = 'food' and section = 'rice' and lower(name) = 'puffed rice'
    );
    if not exists (
      select 1 from public.menu_items
      where business = 'food' and section = 'rice' and is_available = true
    ) then
      update public.menu_items
      set is_available = true, stock = coalesce(stock, 20), daily_stock_limit = coalesce(daily_stock_limit, 20)
      where id = (
        select id from public.menu_items
        where business = 'food' and section = 'rice'
        order by name asc
        limit 1
      );
    end if;
  end if;
end;
$$;
