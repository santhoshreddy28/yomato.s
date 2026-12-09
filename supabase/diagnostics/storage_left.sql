-- READ-ONLY. Shows how much database and file storage Yomato uses and how much is left.
-- Change the two limits below if you are not on the Supabase Free plan
-- (Free: 500 MB database, 1 GB file storage. Pro: 8 GB database, 100 GB file storage).
with limits as (select 500::numeric as db_limit_mb, 1024::numeric as file_limit_mb),
db as (select round(pg_database_size(current_database()) / 1048576.0, 1) as used_mb),
files as (
  select round(coalesce(sum((metadata->>'size')::bigint), 0) / 1048576.0, 1) as used_mb,
         count(*) as file_count
    from storage.objects
)
select 'Database'      as what, db.used_mb as used_mb, l.db_limit_mb as limit_mb,
       round(l.db_limit_mb - db.used_mb, 1) as left_mb,
       round(100 * db.used_mb / l.db_limit_mb, 1) as used_percent, null::bigint as files
  from db, limits l
union all
select 'File storage (food/promo photos)', f.used_mb, l.file_limit_mb,
       round(l.file_limit_mb - f.used_mb, 1), round(100 * f.used_mb / l.file_limit_mb, 1), f.file_count
  from files f, limits l;

-- Biggest tables (run this part separately if you want the breakdown)
select n.nspname || '.' || c.relname as table_name,
       pg_size_pretty(pg_total_relation_size(c.oid)) as total_size,
       c.reltuples::bigint as approx_rows
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where c.relkind = 'r' and n.nspname in ('public', 'private', 'storage', 'auth')
 order by pg_total_relation_size(c.oid) desc
 limit 15;
