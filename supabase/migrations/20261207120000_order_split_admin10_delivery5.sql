-- Per-order split: admin keeps 10 (the student's game discount comes out of it), 5 is the
-- delivery amount, and the delivery person gets the rest of what the student paid.
-- Cleared-history totals now keep those amounts (and only count DELIVERED orders).
alter table public.section_profit_totals
  add column if not exists delivered_orders bigint not null default 0,
  add column if not exists admin_share numeric not null default 0,
  add column if not exists delivery_fee numeric not null default 0,
  add column if not exists rider_share numeric not null default 0;

-- Carry the old per-item totals over so earlier history is not lost.
update public.section_profit_totals
   set admin_share = greatest(0, delivered_items * 10 - game_discount),
       rider_share = greatest(0, subtotal - delivered_items * 10)
 where delivered_orders = 0 and admin_share = 0 and rider_share = 0 and delivered_items > 0;

create or replace function public.clear_section_orders(p_section text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_count integer := 0; v_dids uuid[]; v_items bigint := 0; v_sales numeric := 0; v_discount numeric := 0;
        v_orders bigint := 0; v_admin numeric := 0; v_rider numeric := 0;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'Not allowed'; end if;
  if p_section not in ('rice','maggie','juices') then raise exception 'Invalid section'; end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_ids from public.orders where section = p_section;
  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 then return jsonb_build_object('deleted', 0, 'section', p_section); end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_dids from public.orders where section = p_section and status = 'Delivered';
  if coalesce(array_length(v_dids, 1), 0) > 0 then
    select coalesce((select sum(quantity) from public.order_items where order_id = any(v_dids)), 0),
           coalesce(sum(subtotal), 0), coalesce(sum(discount), 0), count(*),
           coalesce(sum(greatest(0, 10 - discount)), 0),
           coalesce(sum(greatest(0, total - greatest(0, 10 - discount) - 5)), 0)
      into v_items, v_sales, v_discount, v_orders, v_admin, v_rider
      from public.orders where id = any(v_dids);
    insert into public.section_profit_totals(section, delivered_items, subtotal, game_discount, delivered_orders, admin_share, delivery_fee, rider_share, updated_at)
    values (p_section, v_items, v_sales, v_discount, v_orders, v_admin, v_orders * 5, v_rider, clock_timestamp())
    on conflict (section) do update set
      delivered_items = public.section_profit_totals.delivered_items + excluded.delivered_items,
      subtotal = public.section_profit_totals.subtotal + excluded.subtotal,
      game_discount = public.section_profit_totals.game_discount + excluded.game_discount,
      delivered_orders = public.section_profit_totals.delivered_orders + excluded.delivered_orders,
      admin_share = public.section_profit_totals.admin_share + excluded.admin_share,
      delivery_fee = public.section_profit_totals.delivery_fee + excluded.delivery_fee,
      rider_share = public.section_profit_totals.rider_share + excluded.rider_share,
      updated_at = clock_timestamp();
  end if;

  if to_regclass('public.order_reviews') is not null then
    execute 'delete from public.order_reviews where order_id = any($1)' using v_ids;
  end if;
  if to_regclass('private.order_delivery_otps') is not null then
    execute 'delete from private.order_delivery_otps where order_id = any($1)' using v_ids;
  end if;
  delete from public.order_items where order_id = any(v_ids);
  delete from public.orders where id = any(v_ids);
  return jsonb_build_object('deleted', v_count, 'section', p_section);
end;
$$;
revoke all on function public.clear_section_orders(text) from public, anon;
grant execute on function public.clear_section_orders(text) to authenticated;
