-- Development migration for a NEW Supabase project. The local prototype does not execute this.
begin;
create table public.portfolios (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 profile jsonb not null default '{}'::jsonb,
 checklist text[] not null default '{}',
 revision bigint not null default 1,
 created_at timestamptz not null default now(),
 unique (id,owner)
);
create table public.weeks (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid(),
 portfolio_id uuid not null,
 week_no integer not null check(week_no > 0),
 start_date date not null, end_date date not null check(end_date >= start_date),
 monitoring_date date,
 reflection text not null default '',
 days jsonb not null default '[]'::jsonb check(jsonb_typeof(days)='array'),
 finalized_at timestamptz,
 snapshot jsonb,
 check((finalized_at is null)=(snapshot is null)),
 foreign key (portfolio_id,owner) references public.portfolios(id,owner) on delete cascade,
 unique(portfolio_id,week_no), unique(id,portfolio_id,owner)
);
create table public.documents (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid(),
 portfolio_id uuid not null,
 week_id uuid,
 category text not null,
 period date,
 path text not null unique check(split_part(path,'/',1)=owner::text),
 filename text not null,
 caption text,
 created_at timestamptz not null default now(),
 check((category in ('A','B'))=(week_id is not null)),
 check((category='C')=(period is not null)),
 check(period is null or extract(day from period)=1),
 foreign key (portfolio_id,owner) references public.portfolios(id,owner) on delete cascade,
 foreign key (week_id,portfolio_id,owner) references public.weeks(id,portfolio_id,owner) on delete restrict
);
create unique index one_weekly_scan on public.documents(week_id,category) where week_id is not null;
create unique index one_evaluation on public.documents(portfolio_id,period) where category='C';
create unique index one_front_page on public.documents(portfolio_id,category) where category in ('cover','host','thanks');
alter table public.portfolios enable row level security;
alter table public.weeks enable row level security;
alter table public.documents enable row level security;
revoke all on public.portfolios, public.weeks, public.documents from anon, authenticated, public;
grant select, insert, update, delete on public.portfolios, public.weeks, public.documents to authenticated;
create policy own_portfolios on public.portfolios for all to authenticated
 using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy own_weeks on public.weeks for all to authenticated
 using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy own_documents on public.documents for all to authenticated
 using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
 values ('ojt-files','ojt-files',false,26214400,array['image/jpeg','image/png','application/pdf']);
create policy ojt_private_files on storage.objects for all to authenticated
 using(bucket_id='ojt-files' and (storage.foldername(name))[1]=(select auth.uid())::text)
 with check(bucket_id='ojt-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
