-- Make Admin Settings section ordering work even if an older database is
-- missing one of the three section_config rows.
create or replace function public.save_section_config(p_sections jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  x jsonb;
begin
  if public.my_role() <> 'admin' then
    raise exception 'Not allowed';
  end if;

  for x in select * from jsonb_array_elements(coalesce(p_sections, '[]'::jsonb)) loop
    insert into public.section_config(section, position, discount_step, order_step, enabled, updated_at)
    values (
      x->>'section',
      greatest(1, coalesce((x->>'position')::integer, 1)),
      greatest(0, coalesce((x->>'discount_step')::numeric, 0)),
      greatest(1, coalesce((x->>'order_step')::integer, 10)),
      coalesce((x->>'enabled')::boolean, true),
      clock_timestamp()
    )
    on conflict (section) do update set
      position = excluded.position,
      discount_step = excluded.discount_step,
      order_step = excluded.order_step,
      enabled = excluded.enabled,
      updated_at = clock_timestamp();
  end loop;
end;
$$;

revoke all on function public.save_section_config(jsonb) from public, anon;
grant execute on function public.save_section_config(jsonb) to authenticated;
