-- Safe to run more than once. Adds attribution and original application URL
-- for jobs imported from external job boards.
alter table public.jobs
  add column if not exists apply_url text,
  add column if not exists source_name text;

create index if not exists jobs_source_apply_url_idx
  on public.jobs (source_name, apply_url)
  where apply_url is not null;
