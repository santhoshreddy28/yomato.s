-- Admin-only daily/history reset for one student-facing section.
create or replace function public.clear_section_orders(p_section text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_count integer := 0;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_ids
  from public.orders where section = p_section;
  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 then return jsonb_build_object('deleted', 0, 'section', p_section); end if;

  if to_regclass('public.order_reviews') is not null then
    execute 'delete from public.order_reviews where order_id = any($1)' using v_ids;
  end if;
  if to_regclass('private.order_delivery_otps') is not null then
    execute 'delete from private.order_delivery_otps where order_id = any($1)' using v_ids;
  end if;
  delete from public.order_items where order_id = any(v_ids);
  delete from public.orders where id = any(v_ids);
  return jsonb_build_object('deleted', v_count, 'section', p_section);
end;
$$;
revoke all on function public.clear_section_orders(text) from public, anon;
grant execute on function public.clear_section_orders(text) to authenticated;
