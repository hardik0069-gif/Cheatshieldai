#!/usr/bin/env bash
# One-time helper: turns this folder into a git repo with one commit per logical piece
# of work, using YOUR git name and email. Delete this file afterwards.
set -euo pipefail

command -v git >/dev/null || { echo "git is not installed"; exit 1; }
[ -e .git ] && { echo ".git already exists. Nothing to do."; exit 1; }
if [ -z "$(git config --global user.name || true)" ] || [ -z "$(git config --global user.email || true)" ]; then
  echo 'Set your identity first:'
  echo '  git config --global user.name "Your Name"'
  echo '  git config --global user.email "you@example.com"   # use the email on your GitHub account'
  exit 1
fi
[ -f .env.local ] && echo "note: .env.local exists. It is git-ignored and will NOT be committed."

git init -q -b main
printf '\nmake-history.sh\n' >> .git/info/exclude

c() { local msg="$1"; shift; git add -- "$@"; git commit -q -m "$msg"; echo "  committed: $msg"; }

c "chore: scaffold Next.js 15 app with TypeScript and Tailwind" \
  .gitignore package.json package-lock.json tsconfig.json next.config.ts eslint.config.mjs postcss.config.mjs public app/favicon.ico app/globals.css app/layout.tsx
c "docs: add product requirements"            docs/prd.md
c "docs: add architecture specification"      docs/architecture.md
c "docs: add design and UI specification"     docs/design.md
c "docs: add 10-phase roadmap"                docs/tasks.md
c "docs: add decision log and score formula"  docs/memory.md
c "docs: add engineering rules"               docs/rules.md
c "feat(db): phase 1 schema with RLS, buckets and server-side scoring" supabase/migrations/001_phase1_schema.sql
c "feat(db): login audit columns and staff approval gate"              supabase/migrations/002_phase2_auth.sql
c "chore: add environment variable template"  .env.local.example
c "feat(lib): validate environment lazily"    lib/env.ts
c "feat(lib): input validation for IDs, PINs and batches" lib/validation.ts
c "feat(lib): random PIN generator and keyed PIN hash"    lib/pin.ts
c "feat(lib): service-role Supabase client (server only)" lib/supabase/admin.ts
c "feat(lib): cookie-based Supabase server client"        lib/supabase/server.ts
c "feat(lib): Supabase browser client"                    lib/supabase/browser.ts
c "feat(auth): login rate limiter that counts before it checks" lib/rate-limit.ts
c "feat(auth): session refresh and route redirects"       lib/supabase/middleware.ts
c "feat(auth): enable middleware"                         middleware.ts
c "feat(api): batch credential generator route"           app/api/credentials/batch/route.ts
c "feat(api): candidate PIN login route"                  app/api/candidate/login/route.ts
c "feat(ui): candidate login page"                        app/login/page.tsx
c "feat(ui): candidate login form"                        app/login/LoginForm.tsx
c "feat(ui): staff login page"                            app/staff/login/page.tsx
c "feat(ui): credential generator page"                   app/staff/credentials/page.tsx
c "feat(ui): batch form with one-time PIN display and CSV" app/staff/credentials/BatchForm.tsx
c "feat(ui): placeholder exam page for logged-in candidates" "app/exam/[id]/page.tsx"
c "feat(ui): home page"                                   app/page.tsx
c "test: PIN generation, hashing and validation"          tests/pin.test.mts
c "chore: add setup doctor script"                        scripts/doctor.mjs
c "docs: add README with setup and Supabase connection"   README.md

echo
if git ls-files | grep -q '^\.env\.local$'; then echo "DANGER: .env.local is tracked"; exit 1; fi
if [ -n "$(git status --porcelain)" ]; then echo "Uncommitted files remain:"; git status --short; fi
echo "Done: $(git rev-list --count HEAD) commits on branch main."
echo
echo "Next: create an EMPTY repo on github.com (no README, no .gitignore), then:"
echo "  git remote add origin https://github.com/<you>/<repo>.git"
echo "  git push -u origin main"
