-- "Clear promotion orders": removes every Store / Promotion order (and its items and OTP) so the admin list is empty.
-- Food/juice/maggie orders, earnings, reviews and promotions themselves are not touched
-- (reviews keep their text because order_reviews.order_id is set to null when an order is removed).
create or replace function public.admin_clear_store_orders()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_n integer;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  select array_agg(id) into v_ids from public.orders where section = 'store';
  if v_ids is null then return 0; end if;
  v_n := array_length(v_ids, 1);
  delete from private.order_delivery_otps where order_id = any(v_ids);
  delete from public.order_items where order_id = any(v_ids);
  delete from public.orders where id = any(v_ids);
  return v_n;
end;
$$;
revoke all on function public.admin_clear_store_orders() from public, anon;
grant execute on function public.admin_clear_store_orders() to authenticated;
