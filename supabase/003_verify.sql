-- Read-only inspection. Run in Supabase SQL Editor as the project administrator.
-- Expect PASS throughout. REVIEW indicates existing policies to inspect.
with expected(tbl, policy_name) as (values
  ('portfolios','own_portfolios'),
  ('weeks','own_weeks'),
  ('documents','own_documents')
), targets as (
  select e.*, to_regclass('public.' || tbl) as oid from expected e
), checks(label, ok) as (
  select 'public.' || tbl || ' exists with RLS enabled',
    exists(select 1 from pg_class c where c.oid=t.oid and c.relrowsecurity)
    from targets t
  union all
  select 'public.' || tbl || ' has its owner policy',
    exists(select 1 from pg_policies p
      where p.schemaname='public' and p.tablename=t.tbl
        and p.policyname=t.policy_name and p.cmd='ALL'
        and p.roles=array['authenticated']::name[]
        and p.qual like '%auth.uid()%' and p.with_check like '%auth.uid()%')
    from targets t
  union all
  select 'public.' || tbl || ' allows authenticated CRUD only',
    has_table_privilege('authenticated',oid,'SELECT')
    and has_table_privilege('authenticated',oid,'INSERT')
    and has_table_privilege('authenticated',oid,'UPDATE')
    and has_table_privilege('authenticated',oid,'DELETE')
    and not has_table_privilege('authenticated',oid,'TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    from targets
  union all
  select 'Unique indexes for weekly scans, monthly evaluations and front pages',
    count(*)=3 from pg_indexes
    where schemaname='public' and tablename='documents'
      and indexname in ('one_weekly_scan','one_evaluation','one_front_page')
      and indexdef like 'CREATE UNIQUE INDEX%'
  union all
  select 'Owner indexes installed by 002', count(*)=3 from pg_indexes
    where schemaname='public' and indexname in
      ('ojt_portfolios_owner_idx','ojt_weeks_owner_idx','ojt_documents_owner_idx')
  union all
  select 'Private ojt-files bucket, 25 MiB, PDF/JPEG/PNG only',
    exists(select 1 from storage.buckets
      where id='ojt-files' and public is false and file_size_limit=26214400
      and allowed_mime_types @> array['application/pdf','image/jpeg','image/png']::text[]
      and allowed_mime_types <@ array['application/pdf','image/jpeg','image/png']::text[])
  union all
  select 'Storage RLS and ojt_private_files policy',
    exists(select 1 from pg_class where oid='storage.objects'::regclass and relrowsecurity)
    and exists(select 1 from pg_policies
      where schemaname='storage' and tablename='objects' and policyname='ojt_private_files'
      and cmd='ALL' and roles=array['authenticated']::name[]
      and qual like '%ojt-files%' and with_check like '%ojt-files%'
      and qual like '%auth.uid()%' and with_check like '%auth.uid()%')
), results as (
  select case when ok then 'PASS' else 'FAIL' end as status, label as check_name from checks
  union all
  select 'REVIEW', 'Additional policy on ' || schemaname || '.' || tablename || ' / ' || policyname
    from pg_policies p
    where (schemaname='storage' and tablename='objects' and policyname<>'ojt_private_files')
       or (schemaname='public' and exists(select 1 from expected e
           where e.tbl=p.tablename and e.policy_name<>p.policyname))
)
select * from results order by case status when 'FAIL' then 0 when 'REVIEW' then 1 else 2 end, check_name;
