-- Match the Juice / Bakery showcase cards to the supplied artwork.
update public.menu_items set image = 'hot-chocolate.png'
where business = 'food' and section = 'juices' and lower(name) = 'hot chocolate';
update public.menu_items set image = 'chilli-popcorn.png'
where business = 'food' and section = 'juices' and lower(name) like '%chilli%popcorn%';
update public.menu_items set image = 'butter-popcorn.png'
where business = 'food' and section = 'juices' and lower(name) like '%butter%popcorn%';
update public.menu_items set image = 'salt-popcorn.png'
where business = 'food' and section = 'juices' and (lower(name) like '%salt%popcorn%' or lower(name) like '%salty%popcorn%');
update public.menu_items set image = 'butterscotch-coffee.jpg'
where business = 'food' and section = 'juices' and lower(name) like '%butterscotch%';
update public.menu_items set image = 'vanilla-coffee.jpg'
where business = 'food' and section = 'juices' and lower(name) like '%vanilla%coffee%';
update public.menu_items set image = 'hazelnut-coffee.jpg'
where business = 'food' and section = 'juices' and lower(name) like '%hazelnut%coffee%';
update public.menu_items set image = 'classic-coffee.jpg'
where business = 'food' and section = 'juices' and lower(name) like '%classic%coffee%';
