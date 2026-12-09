-- =====================================================================
-- CheatShield AI — Phase 3 migration. Run AFTER 001 and 002.
-- =====================================================================

-- 1. Consent record, retake counter, capture time, device hints
alter table public.candidate_credentials
  add column consented_at         timestamptz,
  add column baseline_uploads     int not null default 0,
  add column baseline_captured_at timestamptz,
  add column baseline_meta        jsonb;   -- self-reported by the browser: a HINT for the recruiter, not proof

-- 2. The server route is now the ONLY thing that can write a baseline photo.
--    (Phase 1 let the browser upload directly. That skips the retake limit and the checks.)
drop policy "candidate uploads own baseline" on storage.objects;
drop policy "candidate sets own baseline path" on public.candidate_credentials;
revoke update (webcam_baseline_path) on public.candidate_credentials from authenticated;

-- 3. Let the app read the new columns (RLS still limits which rows)
grant select (consented_at, baseline_uploads, baseline_captured_at, baseline_meta)
  on public.candidate_credentials to authenticated;
