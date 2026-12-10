-- =====================================================================
-- TalenTO Resourcing - complete database schema (Supabase / Postgres)
-- Run ONCE in: Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe to re-run: every statement is idempotent.
-- Roles: candidate | employer | admin
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. PROFILES (one row per auth user)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  role             text not null default 'candidate' check (role in ('candidate','employer','admin')),
  full_name        text,
  email            text,
  phone            text,
  city             text,
  headline         text,
  skills           text,
  experience_years numeric,
  resume_path      text,
  resume_name      text,
  company_name     text,
  company_website  text,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

-- helper: is the current user an active admin? (SECURITY DEFINER avoids RLS recursion)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active);
$$;

-- auto-create a profile when someone signs up (role can only be candidate or employer)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'candidate');
begin
  if r not in ('candidate','employer') then r := 'candidate'; end if;
  insert into public.profiles (id, role, full_name, email, phone, company_name)
  values (
    new.id, r,
    nullif(left(new.raw_user_meta_data->>'full_name', 120), ''),
    new.email,
    nullif(left(new.raw_user_meta_data->>'phone', 30), ''),
    nullif(left(new.raw_user_meta_data->>'company_name', 160), '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- nobody can promote themselves or change protected columns
create or replace function public.guard_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.is_active := old.is_active;
    new.email := old.email;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

alter table public.profiles enable row level security;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 2. JOBS
-- ---------------------------------------------------------------------
create table if not exists public.jobs (
  id                uuid primary key default gen_random_uuid(),
  employer_id       uuid references public.profiles(id) on delete set null,
  title             text not null check (char_length(title) between 3 and 160),
  company_name      text,
  location          text,
  category          text,
  job_type          text default 'Full-time',
  work_mode         text default 'On-site',
  experience        text,
  salary_min        numeric,
  salary_max        numeric,
  salary_hidden     boolean not null default false,
  short_description text,
  description       text,
  status            text not null default 'pending'
                    check (status in ('draft','pending','published','closed','rejected')),
  is_featured       boolean not null default false,
  published_at      timestamptz,
  expires_at        timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists jobs_status_pub_idx on public.jobs (status, published_at desc);
create index if not exists jobs_employer_idx on public.jobs (employer_id);

-- employers cannot publish or feature their own jobs: admin approval is required
create or replace function public.guard_job()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.employer_id := auth.uid();
      new.is_featured := false;
      if new.status not in ('draft','pending') then new.status := 'pending'; end if;
    else
      new.employer_id := old.employer_id;
      new.is_featured := old.is_featured;
      if new.status = 'published' and old.status is distinct from 'published' then
        new.status := 'pending';
      end if;
      if new.status = 'rejected' and old.status is distinct from 'rejected' then
        new.status := old.status;
      end if;
    end if;
  end if;
  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
drop trigger if exists trg_guard_job on public.jobs;
create trigger trg_guard_job before insert or update on public.jobs
  for each row execute function public.guard_job();

alter table public.jobs enable row level security;
drop policy if exists jobs_public_read on public.jobs;
create policy jobs_public_read on public.jobs for select to anon, authenticated
  using (status = 'published' and (expires_at is null or expires_at > now()));
drop policy if exists jobs_owner_read on public.jobs;
create policy jobs_owner_read on public.jobs for select to authenticated
  using (employer_id = auth.uid() or public.is_admin());
drop policy if exists jobs_employer_insert on public.jobs;
create policy jobs_employer_insert on public.jobs for insert to authenticated
  with check (
    public.is_admin()
    or (employer_id = auth.uid()
        and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'employer' and p.is_active))
  );
drop policy if exists jobs_owner_update on public.jobs;
create policy jobs_owner_update on public.jobs for update to authenticated
  using (employer_id = auth.uid() or public.is_admin())
  with check (employer_id = auth.uid() or public.is_admin());
drop policy if exists jobs_owner_delete on public.jobs;
create policy jobs_owner_delete on public.jobs for delete to authenticated
  using (employer_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 3. APPLICATIONS + SAVED JOBS
-- ---------------------------------------------------------------------
create table if not exists public.applications (
  id           uuid primary key default gen_random_uuid(),
  job_id       uuid not null references public.jobs(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  status       text not null default 'submitted'
               check (status in ('submitted','reviewed','shortlisted','interview','selected','rejected','withdrawn')),
  cover_note   text check (cover_note is null or char_length(cover_note) <= 3000),
  resume_path  text,
  created_at   timestamptz not null default now(),
  unique (job_id, candidate_id)
);
create index if not exists applications_job_idx on public.applications (job_id);
create index if not exists applications_candidate_idx on public.applications (candidate_id);

create or replace function public.guard_application()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.job_id := old.job_id;
    new.candidate_id := old.candidate_id;
    new.resume_path := old.resume_path;
    new.cover_note := old.cover_note;
    new.created_at := old.created_at;
    -- candidates may only withdraw their own application
    if auth.uid() = old.candidate_id and new.status <> 'withdrawn' then
      new.status := old.status;
    end if;
    -- employers cannot set a candidate-only status
    if auth.uid() <> old.candidate_id and new.status = 'withdrawn' then
      new.status := old.status;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_application on public.applications;
create trigger trg_guard_application before update on public.applications
  for each row execute function public.guard_application();

alter table public.applications enable row level security;
drop policy if exists apps_candidate_read on public.applications;
create policy apps_candidate_read on public.applications for select to authenticated
  using (candidate_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));
drop policy if exists apps_candidate_insert on public.applications;
create policy apps_candidate_insert on public.applications for insert to authenticated
  with check (
    candidate_id = auth.uid() and status = 'submitted'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'candidate' and p.is_active)
    and exists (select 1 from public.jobs j where j.id = job_id and j.status = 'published'
                and (j.expires_at is null or j.expires_at > now()))
  );
drop policy if exists apps_update on public.applications;
create policy apps_update on public.applications for update to authenticated
  using (candidate_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()))
  with check (candidate_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));
drop policy if exists apps_admin_delete on public.applications;
create policy apps_admin_delete on public.applications for delete to authenticated
  using (public.is_admin());

-- candidates can still see the jobs they applied to (even after the job is closed).
-- SECURITY DEFINER function avoids an RLS loop between jobs <-> applications.
create or replace function public.has_applied(jid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.applications where job_id = jid and candidate_id = auth.uid());
$$;
drop policy if exists jobs_applicant_read on public.jobs;
create policy jobs_applicant_read on public.jobs for select to authenticated
  using (public.has_applied(id));

-- employers may read the profile of candidates who applied to THEIR jobs.
-- SECURITY DEFINER avoids "infinite recursion" between profiles <-> applications <-> jobs policies.
create or replace function public.is_my_applicant(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.applications a join public.jobs j on j.id = a.job_id
    where a.candidate_id = pid and j.employer_id = auth.uid()
  );
$$;
drop policy if exists profiles_employer_read_applicants on public.profiles;
create policy profiles_employer_read_applicants on public.profiles for select to authenticated
  using (public.is_my_applicant(id));

create table if not exists public.saved_jobs (
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  job_id       uuid not null references public.jobs(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (candidate_id, job_id)
);
alter table public.saved_jobs enable row level security;
drop policy if exists saved_own on public.saved_jobs;
create policy saved_own on public.saved_jobs for all to authenticated
  using (candidate_id = auth.uid()) with check (candidate_id = auth.uid());

-- ---------------------------------------------------------------------
-- 4. ENQUIRIES (contact form + employer hiring requests)
-- ---------------------------------------------------------------------
create table if not exists public.enquiries (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null default 'general' check (kind in ('general','employer')),
  name       text not null check (char_length(name) between 2 and 120),
  email      text not null check (email like '%@%' and char_length(email) <= 200),
  phone      text,
  company    text,
  message    text not null check (char_length(message) between 5 and 3000),
  status     text not null default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz not null default now()
);

-- simple spam guard: max 5 enquiries per email per hour
create or replace function public.limit_enquiries()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.enquiries
      where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many enquiries from this email. Please try again later.';
  end if;
  new.status := 'new';
  return new;
end $$;
drop trigger if exists trg_limit_enquiries on public.enquiries;
create trigger trg_limit_enquiries before insert on public.enquiries
  for each row execute function public.limit_enquiries();

alter table public.enquiries enable row level security;
drop policy if exists enquiries_insert on public.enquiries;
create policy enquiries_insert on public.enquiries for insert to anon, authenticated with check (true);
drop policy if exists enquiries_admin on public.enquiries;
create policy enquiries_admin on public.enquiries for select to authenticated using (public.is_admin());
drop policy if exists enquiries_admin_update on public.enquiries;
create policy enquiries_admin_update on public.enquiries for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists enquiries_admin_delete on public.enquiries;
create policy enquiries_admin_delete on public.enquiries for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- 5. WEBSITE CONTENT: FAQs, testimonials, settings
-- ---------------------------------------------------------------------
create table if not exists public.faqs (
  id           uuid primary key default gen_random_uuid(),
  question     text not null,
  answer       text not null,
  sort_order   int not null default 0,
  is_published boolean not null default true
);
create table if not exists public.testimonials (
  id           uuid primary key default gen_random_uuid(),
  quote        text not null,
  author_name  text not null,
  author_role  text,
  sort_order   int not null default 0,
  is_published boolean not null default true
);
create table if not exists public.settings (
  key   text primary key,
  value text
);

alter table public.faqs enable row level security;
alter table public.testimonials enable row level security;
alter table public.settings enable row level security;

drop policy if exists faqs_read on public.faqs;
create policy faqs_read on public.faqs for select to anon, authenticated using (is_published or public.is_admin());
drop policy if exists faqs_admin on public.faqs;
create policy faqs_admin on public.faqs for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists testimonials_read on public.testimonials;
create policy testimonials_read on public.testimonials for select to anon, authenticated using (is_published or public.is_admin());
drop policy if exists testimonials_admin on public.testimonials;
create policy testimonials_admin on public.testimonials for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select to anon, authenticated using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 6. PAID CAREER SERVICES + MANUAL UPI ORDERS
-- ---------------------------------------------------------------------
create table if not exists public.services (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  audience    text not null default 'candidate' check (audience in ('candidate','employer')),
  description text,
  features    text[] not null default '{}',
  price_inr   numeric,
  is_active   boolean not null default true,
  sort_order  int not null default 0
);
create table if not exists public.service_orders (
  id         uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete restrict,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  amount_inr numeric not null default 0,
  utr        text check (utr is null or char_length(utr) between 6 and 40),
  note       text check (note is null or char_length(note) <= 1000),
  status     text not null default 'pending' check (status in ('pending','paid','rejected','completed')),
  created_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.service_orders (user_id);

-- the amount ALWAYS comes from the services table, never from the browser
create or replace function public.guard_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    select coalesce(price_inr, 0) into new.amount_inr from public.services where id = new.service_id and is_active;
    if not found then raise exception 'This service is not available.'; end if;
    if auth.uid() is not null then new.user_id := auth.uid(); end if;
    new.status := 'pending';
  else
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Only an admin can change an order.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_order on public.service_orders;
create trigger trg_guard_order before insert or update on public.service_orders
  for each row execute function public.guard_order();

alter table public.services enable row level security;
alter table public.service_orders enable row level security;
drop policy if exists services_read on public.services;
create policy services_read on public.services for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists services_admin on public.services;
create policy services_admin on public.services for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists orders_read on public.service_orders;
create policy orders_read on public.service_orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists orders_insert on public.service_orders;
create policy orders_insert on public.service_orders for insert to authenticated with check (user_id = auth.uid());
drop policy if exists orders_admin_update on public.service_orders;
create policy orders_admin_update on public.service_orders for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 7. STORAGE: private "resumes" bucket
--    candidate: own folder | admin: all | employer: only applicants of own jobs
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880,
        array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = 5242880;

drop policy if exists resumes_insert_own on storage.objects;
create policy resumes_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists resumes_update_own on storage.objects;
create policy resumes_update_own on storage.objects for update to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists resumes_delete_own on storage.objects;
create policy resumes_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'resumes' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists resumes_read on storage.objects;
create policy resumes_read on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
      or exists (
        select 1 from public.applications a join public.jobs j on j.id = a.job_id
        where a.resume_path = storage.objects.name and j.employer_id = auth.uid()
      )
    )
  );

-- ---------------------------------------------------------------------
-- 8. STARTER CONTENT (edit later from the Admin panel)
-- ---------------------------------------------------------------------
insert into public.settings (key, value) values
  ('upi_id', ''), ('upi_name', 'TalenTO Resourcing'), ('payment_note', 'After paying, enter the UTR / transaction ID so we can verify your payment.')
on conflict (key) do nothing;

insert into public.services (name, audience, description, features, price_inr, sort_order)
select * from (values
  ('Resume Building', 'candidate', 'Professional resume structure and presentation.', array['ATS-friendly format','2 free revisions','Delivered in 48 hours'], 499::numeric, 1),
  ('ATS Resume Optimization', 'candidate', 'Improve clarity, relevance and ATS readability.', array['Keyword analysis','Profile review','Optimised final resume'], 799::numeric, 2),
  ('Career & Interview Guidance', 'candidate', 'Practical preparation for your next career step.', array['1:1 mock interview','Feedback report','Career roadmap session'], 1499::numeric, 3)
) as v(name, audience, description, features, price_inr, sort_order)
where not exists (select 1 from public.services);

insert into public.faqs (question, answer, sort_order)
select * from (values
  ('Is there any fee for applying to jobs?', 'No. Applying to jobs on TalenTO Resourcing is completely free. Career-support services are optional and paid separately.', 1),
  ('How do I apply for a job?', 'Create a free candidate account, upload your resume and click Apply Now on any opening. You can track every application from your dashboard.', 2),
  ('How can employers hire through TalenTO?', 'Register as an employer, post your requirement and our team will review and publish it. You can also send a hiring enquiry and we will get in touch.', 3),
  ('How long does it take for my job posting to go live?', 'New postings are reviewed by our team, usually within one working day.', 4),
  ('Is my resume visible to everyone?', 'No. Your resume is stored privately. Only you, our team and employers whose jobs you applied to can open it.', 5)
) as v(question, answer, sort_order)
where not exists (select 1 from public.faqs);

-- =====================================================================
-- AFTER RUNNING: sign up on the website, then make yourself admin:
--   update public.profiles set role = 'admin' where email = 'YOU@EXAMPLE.COM';
-- =====================================================================

-- ---------------------------------------------------------------------
-- 9. API PERMISSIONS
-- Row Level Security above decides WHICH rows; these grants let the API roles touch the tables at all.
-- (Newer Supabase projects may not grant these automatically, so we state them explicitly.)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.jobs, public.faqs, public.testimonials, public.services, public.settings to anon;
grant insert on public.enquiries to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.has_applied(uuid) to authenticated;
grant execute on function public.is_my_applicant(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 10. TALENTO INTERNSHIP PROGRAM (posted only by TalenTO admins)
-- ---------------------------------------------------------------------
create table if not exists public.internship_programs (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 3 and 140),
  domain      text,
  duration    text,
  mode        text not null default 'Remote',
  stipend     text,
  seats       int,
  description text,
  eligibility text,
  perks       text[] not null default '{}',
  deadline    date,
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.internship_programs enable row level security;
drop policy if exists intern_prog_read on public.internship_programs;
create policy intern_prog_read on public.internship_programs for select to anon, authenticated
  using (is_active or public.is_admin());
drop policy if exists intern_prog_admin on public.internship_programs;
create policy intern_prog_admin on public.internship_programs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create table if not exists public.internship_applications (
  id            uuid primary key default gen_random_uuid(),
  program_id    uuid not null references public.internship_programs(id) on delete cascade,
  user_id       uuid references public.profiles(id) on delete set null,
  full_name     text not null check (char_length(full_name) between 2 and 120),
  email         text not null check (email like '%@%' and char_length(email) <= 200),
  phone         text not null check (char_length(phone) between 8 and 20),
  college       text not null check (char_length(college) between 2 and 200),
  course        text,
  year_of_study text,
  city          text,
  why           text check (why is null or char_length(why) <= 2000),
  resume_link   text check (resume_link is null or char_length(resume_link) <= 500),
  status        text not null default 'new' check (status in ('new','shortlisted','selected','rejected')),
  created_at    timestamptz not null default now(),
  unique (program_id, email)
);
create index if not exists intern_apps_program_idx on public.internship_applications (program_id);

create or replace function public.guard_intern_application()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.internship_programs;
begin
  select * into p from public.internship_programs where id = new.program_id;
  if p.id is null or not p.is_active then
    raise exception 'This internship program is not open for applications.';
  end if;
  if p.deadline is not null and p.deadline < current_date then
    raise exception 'The deadline for this program has passed.';
  end if;
  new.email := lower(trim(new.email));
  new.status := 'new';
  new.user_id := auth.uid();
  if (select count(*) from public.internship_applications
      where email = new.email and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many applications from this email. Please try again later.';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_intern_application on public.internship_applications;
create trigger trg_guard_intern_application before insert on public.internship_applications
  for each row execute function public.guard_intern_application();

alter table public.internship_applications enable row level security;
drop policy if exists intern_app_insert on public.internship_applications;
create policy intern_app_insert on public.internship_applications for insert to anon, authenticated with check (true);
drop policy if exists intern_app_read on public.internship_applications;
create policy intern_app_read on public.internship_applications for select to authenticated
  using (public.is_admin() or user_id = auth.uid());
drop policy if exists intern_app_admin_update on public.internship_applications;
create policy intern_app_admin_update on public.internship_applications for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists intern_app_admin_delete on public.internship_applications;
create policy intern_app_admin_delete on public.internship_applications for delete to authenticated
  using (public.is_admin());

grant select on public.internship_programs to anon;
grant insert on public.internship_applications to anon;
grant select, insert, update, delete on public.internship_programs, public.internship_applications to authenticated;
