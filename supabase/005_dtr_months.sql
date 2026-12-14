-- Run after 004. Keep historical DTRs without dates until the student assigns a month.
begin;
do $$
declare old_rule text;
begin
 select conname into old_rule from pg_constraint
 where conrelid='public.documents'::regclass and contype='c'
 and conname <> 'ojt_month_categories'
 and pg_get_constraintdef(oid) like '%category%''C''%period IS NOT NULL%';
 if old_rule is not null then
   execute format('alter table public.documents drop constraint %I',old_rule);
 end if;
end $$;
alter table public.documents drop constraint if exists ojt_month_categories;
alter table public.documents add constraint ojt_month_categories check (
 case when category='C' then period is not null
      when category='time' then true
      else period is null end
);
create unique index if not exists one_dtr_month on public.documents(portfolio_id,period)
 where category='time' and period is not null;
notify pgrst,'reload schema';
commit;
