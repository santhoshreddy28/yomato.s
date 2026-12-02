-- Ensure the shared Juice/Bakery portal is a delivery account and can manage
-- both Juice/Bakery and Maggie section settings.
update public.profiles p
set role = 'delivery', business = 'food', delivery_scope = 'juices'
from auth.users u
where u.id = p.id and lower(u.email) = 'delivery1@yomato.in';

create or replace function public.delivery_section_allowed(p_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() = 'admin'
    or (
      (public.my_role() = 'delivery' or exists (select 1 from public.profiles where id = auth.uid() and delivery_scope in ('food','juices','maggie')))
      and (
        (coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'food' and p_section = 'rice')
        or (coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'juices' and p_section in ('juices','maggie'))
      )
    );
$$;
revoke all on function public.delivery_section_allowed(text) from public, anon;
grant execute on function public.delivery_section_allowed(text) to authenticated;

-- Some older delivery profiles were created with a stale role value. Allow
-- the explicitly scoped shared delivery account to save its own sections.
create or replace function public.save_section_config(p_sections jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  x jsonb;
  v_role text := public.my_role();
  v_scope text := (select p.delivery_scope from public.profiles p where p.id = auth.uid());
  v_staff boolean := v_role in ('admin','delivery') or v_scope in ('food','juices','maggie');
  v_section text;
begin
  if not v_staff then raise exception 'Not allowed'; end if;
  for x in select * from jsonb_array_elements(p_sections) loop
    v_section := x->>'section';
    if v_role <> 'admin' and not public.delivery_section_allowed(v_section) then continue; end if;
    update public.section_config
      set position = greatest(1, (x->>'position')::integer),
          discount_step = greatest(0, (x->>'discount_step')::numeric),
          order_step = greatest(1, (x->>'order_step')::integer),
          enabled = coalesce((x->>'enabled')::boolean, true),
          updated_at = clock_timestamp()
      where section = v_section;
  end loop;
end;
$$;
revoke all on function public.save_section_config(jsonb) from public, anon;
grant execute on function public.save_section_config(jsonb) to authenticated;
