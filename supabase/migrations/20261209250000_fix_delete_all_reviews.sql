-- Supabase rejects a DELETE without a WHERE clause ("DELETE requires a WHERE clause").
-- "Delete all reviews" therefore failed. Same function, now with an explicit (always-true) WHERE.
create or replace function public.admin_clear_reviews()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  delete from public.order_reviews where true;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.admin_clear_reviews() from public, anon;
grant execute on function public.admin_clear_reviews() to authenticated;
