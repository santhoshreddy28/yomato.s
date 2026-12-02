-- The shared Fresh juice / Bakery delivery account also manages Maggie.
-- Keep the account scoped to only these two sections.
create or replace function public.delivery_section_allowed(p_section text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() = 'admin'
    or (
      public.my_role() = 'delivery'
      and (
        coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') =
          case when p_section = 'rice' then 'food' else p_section end
        or (
          coalesce((select delivery_scope from public.profiles where id = auth.uid()), 'food') = 'juices'
          and p_section = 'maggie'
        )
      )
    );
$$;
revoke all on function public.delivery_section_allowed(text) from public, anon;
grant execute on function public.delivery_section_allowed(text) to authenticated;
