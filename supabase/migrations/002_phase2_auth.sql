-- =====================================================================
-- CheatShield AI — Phase 2 migration. Run AFTER phase1_schema.sql.
-- =====================================================================

-- 1. Login audit log: record who tried which ID, and which credential succeeded
alter table public.login_attempts
  add column candidate_label text,
  add column credential_id uuid references public.candidate_credentials(id) on delete set null;

create index on public.login_attempts (exam_id, candidate_label, attempted_at);
create index on public.login_attempts (credential_id);

-- 2. Stop strangers from becoming recruiters.
--    Anyone can call Supabase's public sign-up endpoint. New accounts now start
--    as 'pending' and can do nothing until the owner approves them.
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('pending','recruiter','owner'));
alter table public.profiles alter column role set default 'pending';

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('recruiter','owner')
  );
$$;
grant execute on function private.is_staff() to authenticated;

drop policy "recruiter manages own exams" on public.exams;
create policy "staff manages own exams" on public.exams
  for all to authenticated
  using (recruiter_id = (select auth.uid()) and private.is_staff())
  with check (recruiter_id = (select auth.uid()) and private.is_staff());

-- Approve a recruiter (run in SQL Editor):
--   update public.profiles set role = 'recruiter' where id = '<their-user-uuid>';
