-- Progressive item allowance shared by Food, Maggie and Juice/Bakery:
-- first item ₹10, then ₹5 for each additional item. The arrow score scales it.
create or replace function public.section_game_discount(p_accuracy numeric, p_item_count integer, p_subtotal numeric)
returns numeric language sql immutable as $$
  select least(greatest(coalesce(p_subtotal, 0), 0),
    round((case when coalesce(p_item_count, 0) > 0 then 10 + (p_item_count - 1) * 5 else 0 end)
      * greatest(0, least(coalesce(p_accuracy, 0), 1))))
$$;
