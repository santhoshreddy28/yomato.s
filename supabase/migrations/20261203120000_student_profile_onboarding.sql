-- Students enter their name, mobile, block and room once (first launch). This stores it on
-- their account so the checkout never asks again; place_order keeps it in sync afterwards.
create or replace function public.save_student_profile(p_name text, p_phone text, p_block text, p_room text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_room  text := regexp_replace(coalesce(p_room, ''), '\D', '', 'g');
begin
  if auth.uid() is null then raise exception 'Please reopen the app and try again.'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Enter your full name'; end if;
  if v_phone !~ '^\d{10}$' then raise exception 'Enter a valid 10-digit mobile number'; end if;
  if coalesce(p_block, '') not in ('A', 'B') then raise exception 'Choose Block A or B'; end if;
  if v_room !~ '^\d{3,4}$' then raise exception 'Enter a valid room number'; end if;
  update public.profiles
     set full_name = left(trim(p_name), 80), phone = v_phone, block = p_block,
         floor = v_room::int / 100, room = v_room
   where id = auth.uid() and role = 'student';
end $$;
revoke all on function public.save_student_profile(text, text, text, text) from public, anon;
grant execute on function public.save_student_profile(text, text, text, text) to authenticated;
