-- =====================================================================
-- CheatShield AI — Phase 1 schema (v4.1, replaces the v4.0 DDL)
-- Run in: Supabase Dashboard -> SQL Editor, on a FRESH project.
-- Order matters. Run the whole file once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Private schema for helper functions (NOT exposed through the API)
-- ---------------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- 1.1 Staff profiles (recruiters + owner). Candidates are NOT here.
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  role         text not null default 'recruiter' check (role in ('recruiter','owner')),
  display_name text,
  created_at   timestamptz not null default now()
);

-- 1.2 Exams
create table public.exams (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  recruiter_id     uuid not null references auth.users(id) on delete restrict,
  status           text not null default 'draft' check (status in ('draft','live','closed')),
  duration_minutes int  not null default 60 check (duration_minutes between 5 and 480),
  created_at       timestamptz not null default now()
);

-- 1.3 Questions (what the candidate sees) and answer keys (what they must NOT see)
create table public.questions (
  id         uuid primary key default gen_random_uuid(),
  exam_id    uuid not null references public.exams(id) on delete cascade,
  position   int  not null,
  prompt     text not null,
  options    jsonb not null,               -- e.g. ["A text","B text","C text","D text"]
  unique (exam_id, position)
);

create table public.answer_keys (
  question_id    uuid primary key references public.questions(id) on delete cascade,
  correct_option int  not null check (correct_option >= 0)
);

-- 1.4 Candidate credentials. PIN is stored as a keyed hash, never as plain text.
--     The hash is made by the server (Phase 2) with a secret key.
create table public.candidate_credentials (
  id                    uuid primary key default gen_random_uuid(),
  exam_id               uuid not null references public.exams(id) on delete cascade,
  candidate_label       text not null,                 -- name or roll number
  shared_email          text not null,                 -- shown to the candidate; NOT a security control
  pin_hash              text not null,
  auth_user_id          uuid unique references auth.users(id) on delete set null,
                                                       -- set by the server after a correct PIN
  webcam_baseline_path  text,                          -- storage path, not a public URL
  status                text not null default 'unused' check (status in ('unused','active','completed')),
  expires_at            timestamptz not null default (now() + interval '7 days'),
  created_at            timestamptz not null default now(),
  unique (exam_id, pin_hash),                          -- no two candidates share a PIN in one exam
  unique (exam_id, candidate_label)
);

-- 1.5 Login attempts (for rate limiting in Phase 2). Server-only table.
create table public.login_attempts (
  id           bigint generated always as identity primary key,
  exam_id      uuid not null,
  ip_hash      text not null,
  succeeded    boolean not null,
  attempted_at timestamptz not null default now()
);

-- 1.6 One session per credential = one attempt per candidate
create table public.exam_sessions (
  id                 uuid primary key default gen_random_uuid(),
  exam_id            uuid not null references public.exams(id) on delete cascade,
  credential_id      uuid not null unique references public.candidate_credentials(id) on delete cascade,
  status             text not null default 'active' check (status in ('active','submitted','abandoned')),
  started_at         timestamptz not null default now(),
  last_heartbeat_at  timestamptz not null default now(),
  ended_at           timestamptz
);

-- 1.7 Candidate answers (proctors can NOT read this table)
create table public.answers (
  session_id      uuid not null references public.exam_sessions(id) on delete cascade,
  question_id     uuid not null references public.questions(id) on delete cascade,
  selected_option int  not null check (selected_option >= 0),
  answered_at     timestamptz not null default now(),
  primary key (session_id, question_id)
);

-- 1.8 Violation types and their score penalties.
--     First four = your memory.md formula. The rest are my additions. Tune them later.
create table public.violation_weights (
  violation_type text primary key,
  penalty        int  not null check (penalty >= 0)
);

insert into public.violation_weights (violation_type, penalty) values
  ('OFF_SCREEN_GAZE',   2),
  ('MULTI_FACE',       15),
  ('AUDIO_ANOMALY',     5),
  ('DEVICE_DETECTED',  25),
  ('MISSING_CANDIDATE',10),
  ('TAB_BLUR',          5),
  ('FULLSCREEN_EXIT',   5),
  ('COPY_PASTE',        3),
  ('HEARTBEAT_LOST',   10);

-- 1.9 Violations belong to a SESSION (a submission may never exist if the candidate closes the tab)
create table public.violations (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references public.exam_sessions(id) on delete cascade,
  violation_type text not null references public.violation_weights(violation_type),
  severity       text not null check (severity in ('LOW','MEDIUM','HIGH','CRITICAL')),
  snapshot_path  text,                                -- path in 'violation-snapshots' bucket
  timestamp_ms   bigint not null,                     -- ms since session start
  created_at     timestamptz not null default now()
);

-- 1.10 Submissions. Created ONLY by the submit_exam() function below.
create table public.exam_submissions (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null unique references public.exam_sessions(id) on delete cascade,
  exam_id            uuid not null references public.exams(id) on delete cascade,
  credential_id      uuid not null unique references public.candidate_credentials(id) on delete cascade,
  exam_score         numeric(5,2) not null,           -- % correct, computed on the server
  integrity_score    int not null,                    -- computed on the server from violations
  submitted_at       timestamptz not null default now(),
  recruiter_approval text not null default 'pending' check (recruiter_approval in ('pending','approved','flagged')),
  approved_by        uuid references auth.users(id),
  approved_at        timestamptz
);

-- 1.11 Telemetry. No fake defaults. Write at most one row per ~30s per candidate.
create table public.system_telemetry (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references public.exam_sessions(id) on delete cascade,
  fps_rate       int,
  ai_latency_ms  int,
  ws_status      text,
  recorded_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Indexes (foreign keys are not indexed automatically in Postgres)
-- ---------------------------------------------------------------------
create index on public.exams (recruiter_id);
create index on public.questions (exam_id);
create index on public.candidate_credentials (exam_id);
create index on public.exam_sessions (exam_id);
create index on public.answers (question_id);
create index on public.violations (session_id, created_at);
create index on public.exam_submissions (exam_id);
create index on public.system_telemetry (session_id, recorded_at);
create index on public.login_attempts (exam_id, ip_hash, attempted_at);

-- ---------------------------------------------------------------------
-- 3. Helper functions (SECURITY DEFINER avoids infinite loops between policies)
-- ---------------------------------------------------------------------
create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'owner');
$$;

create function private.owns_exam(p_exam uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.exams where id = p_exam and recruiter_id = (select auth.uid()));
$$;

create function private.owns_credential(p_cred uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.candidate_credentials where id = p_cred and auth_user_id = (select auth.uid()));
$$;

create function private.has_credential_for_exam(p_exam uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.candidate_credentials where exam_id = p_exam and auth_user_id = (select auth.uid()));
$$;

create function private.owns_active_session(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.exam_sessions s
    join public.candidate_credentials c on c.id = s.credential_id
    where s.id = p_session and s.status = 'active' and c.auth_user_id = (select auth.uid())
  );
$$;

create function private.has_active_session_for_exam(p_exam uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.exam_sessions s
    join public.candidate_credentials c on c.id = s.credential_id
    where s.exam_id = p_exam and s.status = 'active' and c.auth_user_id = (select auth.uid())
  );
$$;

create function private.can_start_session(p_cred uuid, p_exam uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.candidate_credentials c
    join public.exams e on e.id = c.exam_id
    where c.id = p_cred and c.exam_id = p_exam
      and c.auth_user_id = (select auth.uid())
      and c.status = 'unused' and c.expires_at > now()
      and e.status = 'live'
  );
$$;

create function private.owns_question(p_question uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.questions q
    join public.exams e on e.id = q.exam_id
    where q.id = p_question and e.recruiter_id = (select auth.uid())
  );
$$;

create function private.owns_session_exam(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.exam_sessions s
    join public.exams e on e.id = s.exam_id
    where s.id = p_session and e.recruiter_id = (select auth.uid())
  );
$$;

-- Integrity score, computed ONLY on the server from the violations table.
create function private.compute_integrity_score(p_session uuid) returns int
language sql stable security definer set search_path = '' as $$
  select greatest(0, 100 - coalesce(sum(w.penalty), 0))::int
  from public.violations v
  join public.violation_weights w on w.violation_type = v.violation_type
  where v.session_id = p_session;
$$;

grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------

-- 4.1 Create a profile for staff sign-ups. Skip anonymous (candidate) users.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(new.is_anonymous, false) then
    insert into public.profiles (id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 4.2 Starting a session marks the credential as 'active'
create function private.mark_credential_active() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.candidate_credentials set status = 'active' where id = new.credential_id;
  return new;
end $$;

create trigger on_session_started
  after insert on public.exam_sessions
  for each row execute function private.mark_credential_active();

-- 4.3 Approval time and approver are set by the database, not by the browser
create function private.stamp_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.recruiter_approval is distinct from old.recruiter_approval then
    new.approved_by := (select auth.uid());
    new.approved_at := case when new.recruiter_approval = 'approved' then now() else null end;
  end if;
  return new;
end $$;

create trigger on_submission_approval
  before update on public.exam_submissions
  for each row execute function private.stamp_approval();

-- ---------------------------------------------------------------------
-- 5. Public functions the candidate app calls (checked inside, not trusted)
-- ---------------------------------------------------------------------

-- 5.1 Submit the exam: score it, compute integrity, close the session.
create function public.submit_exam(p_session_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_session   public.exam_sessions;
  v_total     int;
  v_correct   int;
  v_exam_score numeric;
  v_integrity int;
  v_sub       uuid;
begin
  if not private.owns_active_session(p_session_id) then
    raise exception 'not allowed';
  end if;

  select * into v_session from public.exam_sessions where id = p_session_id;

  select count(*) into v_total from public.questions where exam_id = v_session.exam_id;

  select count(*) into v_correct
  from public.answers a
  join public.answer_keys k
    on k.question_id = a.question_id and k.correct_option = a.selected_option
  where a.session_id = p_session_id;

  v_exam_score := case when v_total = 0 then 0 else round(100.0 * v_correct / v_total, 2) end;
  v_integrity  := private.compute_integrity_score(p_session_id);

  insert into public.exam_submissions (session_id, exam_id, credential_id, exam_score, integrity_score)
  values (p_session_id, v_session.exam_id, v_session.credential_id, v_exam_score, v_integrity)
  returning id into v_sub;

  update public.exam_sessions set status = 'submitted', ended_at = now() where id = p_session_id;
  update public.candidate_credentials set status = 'completed' where id = v_session.credential_id;

  return v_sub;
end $$;

-- 5.2 What the candidate may see about their own result.
--     The 24-hour lock lives HERE, in the database. Hiding it in the UI is not enough.
--     Rule (my decision, change if you disagree): released = approved AND
--     now() >= greatest(approved_at, submitted_at + 24h).
create function public.get_my_result(p_credential_id uuid)
returns table (result_state text, result_release_at timestamptz, result_score numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  s         public.exam_submissions;
  v_release timestamptz;
begin
  if not private.owns_credential(p_credential_id) then
    raise exception 'not allowed';
  end if;

  select * into s from public.exam_submissions where credential_id = p_credential_id;

  if not found then
    return query select 'not_submitted'::text, null::timestamptz, null::numeric;
    return;
  end if;

  if s.recruiter_approval = 'pending' then
    return query select 'pending_review'::text, null::timestamptz, null::numeric;
  elsif s.recruiter_approval = 'flagged' then
    return query select 'under_review'::text, null::timestamptz, null::numeric;
  else
    v_release := greatest(s.approved_at, s.submitted_at + interval '24 hours');
    if now() < v_release then
      return query select 'locked'::text, v_release, null::numeric;
    else
      return query select 'released'::text, v_release, s.exam_score;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.exams                 enable row level security;
alter table public.questions             enable row level security;
alter table public.answer_keys           enable row level security;
alter table public.candidate_credentials enable row level security;
alter table public.login_attempts        enable row level security;  -- no policies = server only
alter table public.exam_sessions         enable row level security;
alter table public.answers               enable row level security;
alter table public.violation_weights     enable row level security;  -- no policies = server only
alter table public.violations            enable row level security;
alter table public.exam_submissions      enable row level security;
alter table public.system_telemetry      enable row level security;

-- profiles
create policy "read own or owner reads all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.is_owner());

-- exams
create policy "recruiter manages own exams" on public.exams
  for all to authenticated
  using (recruiter_id = (select auth.uid()))
  with check (recruiter_id = (select auth.uid()));

create policy "owner reads all exams" on public.exams
  for select to authenticated using (private.is_owner());

create policy "candidate reads own exam" on public.exams
  for select to authenticated using (private.has_credential_for_exam(id));

-- questions: author manages; candidate reads only during an active session
create policy "recruiter manages questions" on public.questions
  for all to authenticated
  using (private.owns_exam(exam_id))
  with check (private.owns_exam(exam_id));

create policy "candidate reads questions while active" on public.questions
  for select to authenticated using (private.has_active_session_for_exam(exam_id));

-- answer keys: author only. Candidates can never read these.
create policy "recruiter manages answer keys" on public.answer_keys
  for all to authenticated
  using (private.owns_question(question_id))
  with check (private.owns_question(question_id));

-- credentials: staff read; candidate reads own row. Writes go through server routes.
create policy "recruiter reads own credentials" on public.candidate_credentials
  for select to authenticated using (private.owns_exam(exam_id));

create policy "owner reads all credentials" on public.candidate_credentials
  for select to authenticated using (private.is_owner());

create policy "candidate reads own credential" on public.candidate_credentials
  for select to authenticated using (auth_user_id = (select auth.uid()));

create policy "candidate sets own baseline path" on public.candidate_credentials
  for update to authenticated
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));

-- sessions
create policy "candidate reads own session" on public.exam_sessions
  for select to authenticated using (private.owns_credential(credential_id));

create policy "candidate starts own session" on public.exam_sessions
  for insert to authenticated with check (private.can_start_session(credential_id, exam_id));

create policy "candidate sends heartbeat" on public.exam_sessions
  for update to authenticated
  using (private.owns_active_session(id))
  with check (private.owns_active_session(id));

create policy "recruiter reads sessions" on public.exam_sessions
  for select to authenticated using (private.owns_exam(exam_id));

create policy "owner reads all sessions" on public.exam_sessions
  for select to authenticated using (private.is_owner());

-- answers: candidate only. No recruiter or owner policy on purpose.
create policy "candidate reads own answers" on public.answers
  for select to authenticated using (private.owns_active_session(session_id));

create policy "candidate writes own answers" on public.answers
  for insert to authenticated
  with check (
    private.owns_active_session(session_id)
    and exists (select 1 from public.questions q
                join public.exam_sessions s on s.exam_id = q.exam_id
                where q.id = question_id and s.id = session_id)
  );

create policy "candidate changes own answers" on public.answers
  for update to authenticated
  using (private.owns_active_session(session_id))
  with check (private.owns_active_session(session_id));

-- violations: candidate can only ADD. Staff can read. Nobody edits or deletes.
create policy "candidate adds violations" on public.violations
  for insert to authenticated with check (private.owns_active_session(session_id));

create policy "recruiter reads violations" on public.violations
  for select to authenticated using (private.owns_session_exam(session_id));

create policy "owner reads all violations" on public.violations
  for select to authenticated using (private.is_owner());

-- submissions: staff read; recruiter can change approval only (see grants below)
create policy "recruiter reads submissions" on public.exam_submissions
  for select to authenticated using (private.owns_exam(exam_id));

create policy "recruiter approves submissions" on public.exam_submissions
  for update to authenticated
  using (private.owns_exam(exam_id))
  with check (private.owns_exam(exam_id));

create policy "owner reads all submissions" on public.exam_submissions
  for select to authenticated using (private.is_owner());

-- telemetry
create policy "candidate adds telemetry" on public.system_telemetry
  for insert to authenticated with check (private.owns_active_session(session_id));

create policy "recruiter reads telemetry" on public.system_telemetry
  for select to authenticated using (private.owns_session_exam(session_id));

create policy "owner reads all telemetry" on public.system_telemetry
  for select to authenticated using (private.is_owner());

-- ---------------------------------------------------------------------
-- 7. Column-level permissions (RLS limits rows; grants limit columns)
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;

-- credentials: nobody reads pin_hash through the API; candidate may only set baseline path
revoke all on public.candidate_credentials from authenticated;
grant select (id, exam_id, candidate_label, shared_email, auth_user_id,
              webcam_baseline_path, status, expires_at, created_at)
  on public.candidate_credentials to authenticated;
grant update (webcam_baseline_path) on public.candidate_credentials to authenticated;

-- sessions: the browser may only update the heartbeat
revoke update, delete on public.exam_sessions from authenticated;
grant update (last_heartbeat_at) on public.exam_sessions to authenticated;

-- submissions: created by submit_exam(); recruiter may only change approval
revoke insert, update, delete on public.exam_submissions from authenticated;
grant update (recruiter_approval) on public.exam_submissions to authenticated;

-- violations and telemetry: append-only from the browser
revoke update, delete on public.violations from authenticated;
revoke update, delete on public.system_telemetry from authenticated;

-- profiles: nobody edits their own role
revoke insert, update, delete on public.profiles from authenticated;

-- functions: no anonymous access
revoke execute on all functions in schema public from public, anon;
grant execute on function public.submit_exam(uuid)   to authenticated;
grant execute on function public.get_my_result(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Storage buckets (private) and policies
--    Snapshot path:  {session_id}/{timestamp}.jpg
--    Baseline path:  {credential_id}/baseline.jpg
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('violation-snapshots', 'violation-snapshots', false, 204800, array['image/jpeg']),
  ('baseline-selfies',    'baseline-selfies',    false, 204800, array['image/jpeg'])
on conflict (id) do nothing;

create policy "candidate uploads own snapshots" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'violation-snapshots'
    and private.owns_active_session(((storage.foldername(name))[1])::uuid)
  );

create policy "recruiter reads snapshots" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'violation-snapshots'
    and private.owns_session_exam(((storage.foldername(name))[1])::uuid)
  );

create policy "candidate uploads own baseline" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'baseline-selfies'
    and private.owns_credential(((storage.foldername(name))[1])::uuid)
  );

create policy "recruiter reads baselines" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'baseline-selfies'
    and exists (
      select 1 from public.candidate_credentials c
      where c.id = ((storage.foldername(name))[1])::uuid and private.owns_exam(c.exam_id)
    )
  );

-- ---------------------------------------------------------------------
-- 9. Realtime (Phase 6 uses these). RLS still applies to what each user receives.
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.violations, public.exam_sessions;

-- =====================================================================
-- END. After running: Dashboard -> Advisors -> Security Advisor should show
-- no "RLS disabled" errors. Make the first account the owner with:
--   update public.profiles set role = 'owner' where id = '<your-auth-user-uuid>';
-- =====================================================================
