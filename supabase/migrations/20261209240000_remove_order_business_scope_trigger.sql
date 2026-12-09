-- ROOT CAUSE of "This order belongs to another service" when the admin changes an order's status
-- or enters the delivery OTP: a leftover trigger on public.orders (not part of this repo's migrations)
-- runs private.enforce_order_business_scope() on every UPDATE and rejects the change.
-- The app no longer uses the old Food/Drinks "business" split (every order is 'food'; per-section access is
-- enforced by the RPCs and RLS), so the trigger only blocks the admin. Remove it.
drop trigger if exists enforce_order_business_scope on public.orders;
drop function if exists private.enforce_order_business_scope();

-- Old, unused status function that also raised the same message (the app calls set_food_order_status /
-- admin_set_order_status instead).
drop function if exists public.set_order_status(uuid, text);
