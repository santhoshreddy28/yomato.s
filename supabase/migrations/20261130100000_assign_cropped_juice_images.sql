-- Use the individually cropped artwork supplied for the Fresh juice / Bakery menu.
-- The files live under public/images/juices/generated/ and have the watermark area removed.
insert into public.menu_items (name, description, price, stock, daily_stock_limit, is_available, business, section)
select v.name, v.description, v.price, 20, 20, false, 'food', 'juices'
from (values
  ('Butterscotch Coffee', 'Creamy iced coffee with butterscotch', 55),
  ('Hazelnut Coffee', 'Creamy iced coffee with roasted hazelnut', 55),
  ('Vanilla Coffee', 'Smooth vanilla iced coffee', 55),
  ('Classic Coffee', 'A classic hot coffee', 35)
) as v(name, description, price)
where not exists (select 1 from public.menu_items m where lower(m.name) = lower(v.name));

update public.menu_items set image = 'generated/jeera-water.png'
where business = 'drinks' and lower(name) = 'jeera water';
update public.menu_items set image = 'generated/hot-chocolate.png'
where business = 'drinks' and lower(name) = 'hot chocolate';
update public.menu_items set image = 'generated/black-salt-lemonade.png'
where business = 'drinks' and lower(name) = 'black salt lemonade';
update public.menu_items set image = 'generated/sugar-lemonade.png'
where business = 'drinks' and lower(name) = 'sugar lemonade';
update public.menu_items set image = 'generated/oreo-shake.png'
where business = 'drinks' and lower(name) = 'oreo shake';
update public.menu_items set image = 'generated/banana-shake.png'
where business = 'drinks' and lower(name) = 'banana shake';
update public.menu_items set image = 'generated/cold-coffee.png'
where business = 'drinks' and lower(name) = 'cold coffee';

-- The production menu stores the same section as food, so support both business labels.
update public.menu_items set image = 'generated/hot-chocolate.png'
where section = 'juices' and lower(name) = 'hot chocolate';
update public.menu_items set image = 'generated/jeera-water.png'
where section = 'juices' and lower(name) = 'jeera water';
update public.menu_items set image = 'generated/black-salt-lemonade.png'
where section = 'juices' and lower(name) = 'black salt lemonade';
update public.menu_items set image = 'generated/sugar-lemonade.png'
where section = 'juices' and lower(name) = 'sugar lemonade';
update public.menu_items set image = 'generated/oreo-shake.png'
where section = 'juices' and lower(name) = 'oreo shake';
update public.menu_items set image = 'generated/banana-shake.png'
where section = 'juices' and lower(name) = 'banana shake';
update public.menu_items set image = 'generated/cold-coffee.png'
where section = 'juices' and lower(name) = 'cold coffee';
update public.menu_items set image = 'generated/salt-popcorn.png'
where section = 'juices' and (lower(name) like '%salt%popcorn%' or lower(name) like '%salty%popcorn%');
update public.menu_items set image = 'generated/butter-popcorn.png'
where section = 'juices' and lower(name) like '%butter%popcorn%';
update public.menu_items set image = 'generated/chilli-popcorn.png'
where section = 'juices' and lower(name) like '%chilli%popcorn%';
update public.menu_items set image = 'generated/butterscotch-coffee.png'
where section = 'juices' and lower(name) like '%butterscotch%';
update public.menu_items set image = 'generated/vanilla-coffee.png'
where section = 'juices' and lower(name) like '%vanilla%coffee%';
update public.menu_items set image = 'generated/hazelnut-coffee.png'
where section = 'juices' and lower(name) like '%hazelnut%coffee%';
update public.menu_items set image = 'generated/classic-coffee.png'
where section = 'juices' and lower(name) like '%classic%coffee%';
