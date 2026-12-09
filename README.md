# CheatShield AI

Zero-cost AI proctoring for remote exams. Next.js 15 + Supabase free tier + client-side AI.

**Status:** Phases 1-3 are done: database, batch PINs and candidate login, onboarding (privacy notice, device check, baseline photo). See `docs/tasks.md` for the 10-phase plan.

## Quick start

```bash
npm install
cp .env.local.example .env.local      # then fill in the 4 values (see below)
npm run doctor                        # checks your setup and tells you what to fix
npm run dev                           # http://localhost:3000
```

## Connect Next.js to Supabase

There is nothing to install in Supabase. The connection is the 3 keys in `.env.local`:

| Variable | Where to find it | Safe in browser? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase -> Project Settings -> API | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page, "anon" / "publishable" key | yes (RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | same page, "service_role" / "secret" key | **NO. Server only. Never commit.** |
| `PIN_PEPPER` | you make it: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | **NO. Back it up.** |

Restart `npm run dev` after every change to `.env.local`.

## Database

Run in the Supabase SQL Editor, in order:
1. `supabase/migrations/001_phase1_schema.sql`
2. `supabase/migrations/002_phase2_auth.sql`
3. `supabase/migrations/003_phase3_baseline.sql`

Then: Authentication -> enable **Anonymous sign-ins**.

## Test data

```sql
-- after creating a user in Authentication -> Users
update public.profiles set role = 'recruiter' where id = '<user-uuid>';
insert into public.exams (title, recruiter_id, status) values ('Demo', '<user-uuid>', 'live') returning id;
```

## Scripts

| Command | What it does |
|---|---|
| `npm run doctor` | checks Node, packages, folders, `.env.local` |
| `npm run typecheck` | TypeScript check |
| `npm test` | PIN, validation, JPEG and photo-quality tests |
| `npm run build` | production build |

## Camera and microphone

Browsers only allow the camera on **HTTPS or `http://localhost`**. Testing from another computer on your network over plain `http://192.168...` will fail the device check. Use Vercel's HTTPS URL.

## Rules

- Never commit `.env.local`. `npm run doctor` warns you if it is tracked.
- The service-role key and `PIN_PEPPER` stay on the server.
