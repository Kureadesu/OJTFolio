-- Run after 001 and 002. No existing rows are removed by this migration.
begin;
create unique index if not exists ojt_single_portfolio on public.portfolios(owner);
alter table public.documents add column if not exists display_order integer not null default 0;

create or replace function public.ojt_load() returns jsonb
language sql stable security invoker set search_path = '' as $$
select jsonb_build_object(
 'revision',p.revision,'profile',p.profile,'checked',p.checklist,
 'weeks',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
   'id',w.id,'num',w.week_no,'start',w.start_date,'end',w.end_date,
   'monitor',coalesce(w.monitoring_date::text,''),'reflection',w.reflection,
   'days',w.days,'snapshot',w.snapshot)) order by w.week_no desc)
   from public.weeks w where w.portfolio_id=p.id),'[]'::jsonb),
 'docs',coalesce((select jsonb_agg(jsonb_build_object(
   'id',d.id,'key',d.category,'week',coalesce(d.week_id::text,''),
   'month',coalesce(to_char(d.period,'YYYY-MM'),''),'caption',coalesce(d.caption,''),
   'path',d.path,'filename',d.filename) order by d.display_order,d.created_at desc)
   from public.documents d where d.portfolio_id=p.id),'[]'::jsonb)
) from public.portfolios p where p.owner=auth.uid()
$$;

create or replace function public.ojt_save(expected bigint, payload jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
 pid uuid;
 rev bigint;
 times jsonb;
begin
 if auth.uid() is null or expected is null or
   jsonb_typeof(payload->'profile') is distinct from 'object' or
   jsonb_typeof(payload->'weeks') is distinct from 'array' or
   jsonb_typeof(payload->'docs') is distinct from 'array' or
   jsonb_typeof(payload->'checked') is distinct from 'array'
 then raise exception 'Invalid portfolio'; end if;
 if expected=0 then
   insert into public.portfolios(owner,revision) values(auth.uid(),0)
   on conflict(owner) do nothing;
 end if;
 update public.portfolios set profile=payload->'profile',
   checklist=array(select jsonb_array_elements_text(payload->'checked')),revision=revision+1
 where owner=auth.uid() and revision=expected returning id,revision into pid,rev;
 if not found then raise exception 'Stale portfolio' using errcode='PT409'; end if;
 -- Rebuild related rows in the same transaction, retaining identifiers and finalization times.
 select jsonb_object_agg(id::text,finalized_at) into times from public.weeks where portfolio_id=pid;
 delete from public.documents where portfolio_id=pid;
 delete from public.weeks where portfolio_id=pid;
 insert into public.weeks(id,portfolio_id,week_no,start_date,end_date,monitoring_date,reflection,days,snapshot,finalized_at)
 select (w->>'id')::uuid,pid,(w->>'num')::int,(w->>'start')::date,(w->>'end')::date,
 nullif(w->>'monitor','')::date,w->>'reflection',w->'days',nullif(w->'snapshot','null'::jsonb),
 case when w->>'snapshot' is not null then coalesce((times->>(w->>'id'))::timestamptz,now()) end
 from jsonb_array_elements(payload->'weeks') w;
 insert into public.documents(id,portfolio_id,week_id,category,period,path,filename,caption,display_order)
 select (d->>'id')::uuid,pid,nullif(d->>'week','')::uuid,d->>'key',
 (nullif(d->>'month','')||'-01')::date,d->>'path',d->>'filename',d->>'caption',pos
 from jsonb_array_elements(payload->'docs') with ordinality as entries(d,pos);
 return rev;
end $$;
revoke all on function public.ojt_load(), public.ojt_save(bigint,jsonb) from public, anon;
grant execute on function public.ojt_load(), public.ojt_save(bigint,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
