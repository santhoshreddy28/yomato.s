-- Juice/Bakery can have several live items at once; Food and Maggie keep one featured item.
create or replace function public.set_section_item_available(p_id uuid, p_available boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_section text;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  select section into v_section from public.menu_items where id = p_id and business = 'food';
  if v_section is null then raise exception 'Menu item not found'; end if;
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
