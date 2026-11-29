-- Add Bakery as the fourth student-facing section.
alter table public.section_config drop constraint if exists section_config_section_check;
alter table public.section_config add constraint section_config_section_check check (section in ('rice','maggie','juices','bakery'));
insert into public.section_config(section, position, discount_step, order_step) values ('bakery', 4, 10, 10)
on conflict (section) do nothing;
