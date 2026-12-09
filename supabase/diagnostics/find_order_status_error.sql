-- READ-ONLY. Changes nothing. Run in the Supabase SQL editor and send me the result rows.
-- It finds which database code produces "This order belongs to another service/section"
-- and "Unsupported order status", and which status functions/triggers your database really has.

-- (1) every function whose body can raise those messages
select 'function that raises the error' as what,
       p.oid::regprocedure::text        as name,
       n.nspname                        as schema,
       (p.prosrc ilike '%another service%')       as says_another_service,
       (p.prosrc ilike '%another delivery section%') as says_another_section,
       (p.prosrc ilike '%unsupported order status%') as says_unsupported
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname in ('public', 'private')
   and (p.prosrc ilike '%another service%' or p.prosrc ilike '%another delivery section%'
        or p.prosrc ilike '%unsupported order status%')

union all
-- (2) every triggers on orders / order_items (a trigger can call the old functions)
select 'trigger', t.tgname || ' on ' || t.tgrelid::regclass::text, 'n/a',
       (pg_get_functiondef(t.tgfoid) ilike '%another service%'),
       (pg_get_functiondef(t.tgfoid) ilike '%another delivery section%'),
       (pg_get_functiondef(t.tgfoid) ilike '%unsupported order status%')
  from pg_trigger t
 where not t.tgisinternal and t.tgrelid in ('public.orders'::regclass, 'public.order_items'::regclass)

union all
-- (3) which of the functions the app now uses actually exist
select 'app function present', x.n, 'public', true, null, null
  from (values ('admin_complete_order'), ('admin_set_order_status'), ('admin_complete_store_order'),
               ('place_store_order'), ('set_food_order_status'), ('verify_delivery_otp')) x(n)
 where exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = x.n)

union all
select 'app function MISSING', x.n, 'public', false, null, null
  from (values ('admin_complete_order'), ('admin_set_order_status'), ('admin_complete_store_order'),
               ('place_store_order'), ('set_food_order_status'), ('verify_delivery_otp')) x(n)
 where not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = x.n)
order by 1, 2;
