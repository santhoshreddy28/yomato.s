-- Menu order: lets the admin choose which items come first (the first 5 are shown as "Top picks").
-- Run once in the Supabase SQL editor. Safe to re-run. Deletes nothing.
alter table public.menu_items add column if not exists sort_order integer;
create index if not exists menu_items_section_order_idx on public.menu_items(section, sort_order);
