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
      public.my_role() = 'delivery'
      and (
        (coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'food' and p_section = 'rice')
        or (coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'juices' and p_section in ('juices','maggie'))
      )
    );
$$;
revoke all on function public.delivery_section_allowed(text) from public, anon;
grant execute on function public.delivery_section_allowed(text) to authenticated;
