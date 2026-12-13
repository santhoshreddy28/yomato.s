-- READ-ONLY health check. Paste into the Supabase SQL editor; it changes nothing.
-- Every row should say ok = true. Anything false means that migration has not been run yet.
select * from (values
  ('store orders (place_store_order)',        exists (select 1 from pg_proc where proname = 'place_store_order')),
  ('admin can complete any order',            exists (select 1 from pg_proc where proname = 'admin_complete_order')),
  ('admin can set any order status',          exists (select 1 from pg_proc where proname = 'admin_set_order_status')),
  ('old business-scope trigger removed',      not exists (select 1 from pg_trigger where tgname = 'enforce_order_business_scope')),
  ('student order alerts (poll_alerts)',      exists (select 1 from pg_proc where proname = 'poll_alerts')),
  ('clear promotion orders',                  exists (select 1 from pg_proc where proname = 'admin_clear_store_orders')),
  ('reviews kept when orders cleared',        exists (select 1 from pg_trigger where tgname = 'guard_review_delete')),
  ('reviews on/off switch',                   exists (select 1 from pg_proc where proname = 'get_reviews_enabled')),
  ('all reviews visible to students',         exists (select 1 from pg_proc where proname = 'get_all_reviews')),
  ('earnings ledger',                         exists (select 1 from information_schema.tables where table_schema = 'public' and table_name like '%earning%'))
) as t(check_name, ok)
order by ok, check_name;
