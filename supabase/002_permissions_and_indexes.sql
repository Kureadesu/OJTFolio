-- Run after 001, including if the earlier OJTfolio ZIP was used for 001.
-- Only affects OJTfolio tables. Safe to run again.
begin;

-- Some Supabase projects grant broad privileges by default. In particular,
-- TRUNCATE is not subject to row-level policies. Limit grants explicitly.
revoke all privileges on table public.portfolios, public.weeks, public.documents
  from public, anon, authenticated;
grant select, insert, update, delete on table
  public.portfolios, public.weeks, public.documents to authenticated;
alter table public.portfolios enable row level security;
alter table public.weeks enable row level security;
alter table public.documents enable row level security;

-- Cover owner-based lookups and document lists across all categories.
create index if not exists ojt_portfolios_owner_idx
  on public.portfolios (owner, created_at desc);
create index if not exists ojt_weeks_owner_idx
  on public.weeks (owner, portfolio_id, week_no desc);
create index if not exists ojt_documents_owner_idx
  on public.documents (owner, portfolio_id, created_at desc);
create index if not exists ojt_documents_portfolio_idx
  on public.documents (portfolio_id, category);

comment on column public.portfolios.profile is
  'Student and host profile using the Profile keys from lib/model.ts.';
comment on column public.portfolios.checklist is
  'Manually completed requirement keys, independent of uploaded files.';
comment on column public.weeks.days is
  'Day[] with date and tasks. Each task stores category, notes and hours.';
comment on column public.weeks.snapshot is
  'Copy of profile when finalized. NULL for drafts.';
comment on column public.documents.period is
  'First calendar day of the evaluation month for Appendix C only.';
comment on column public.documents.path is
  'Object key within private bucket ojt-files. First directory must be auth.uid().';

notify pgrst, 'reload schema';
commit;
