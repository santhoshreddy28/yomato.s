-- Restore the student update-line table and admin save/read RPCs.
create table if not exists public.portal_notice (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  text text not null default 'Some parts of the website are being updated — you can still order your food and get it delivered to your room.',
  updated_at timestamptz not null default now()
);

insert into public.portal_notice(id) values (1)
on conflict (id) do nothing;

alter table public.portal_notice enable row level security;
revoke all on public.portal_notice from public, anon, authenticated;

create or replace function public.get_portal_notice()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object('enabled', enabled, 'text', text)
  from public.portal_notice
  where id = 1;
$$;

revoke all on function public.get_portal_notice() from public, anon;
grant execute on function public.get_portal_notice() to authenticated;

create or replace function public.save_portal_notice(p_enabled boolean, p_text text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare n public.portal_notice;
begin
  if public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  update public.portal_notice
  set enabled = coalesce(p_enabled, false),
      text = coalesce(nullif(trim(p_text), ''), text),
      updated_at = now()
  where id = 1
  returning * into n;
  return jsonb_build_object('enabled', n.enabled, 'text', n.text);
end;
$$;

revoke all on function public.save_portal_notice(boolean, text) from public, anon;
grant execute on function public.save_portal_notice(boolean, text) to authenticated;
