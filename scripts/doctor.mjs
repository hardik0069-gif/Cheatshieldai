// Run: npm run doctor
// Checks the most common setup mistakes and tells you exactly what to fix.
import { existsSync, readFileSync } from 'node:fs'

const results = []
const ok = (m) => results.push(['PASS', m])
const bad = (m, fix) => results.push(['FAIL', m + (fix ? `\n       fix: ${fix}` : '')])
const warn = (m) => results.push(['WARN', m])
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null } }

// 1. Node
const nodeMajor = Number(process.versions.node.split('.')[0])
if (nodeMajor >= 20) ok(`Node ${process.versions.node}`)
else bad(`Node ${process.versions.node} is too old`, 'install Node 20 or newer')

// 2. Packages
const pkg = readJson('package.json')
if (!pkg) bad('package.json not found', 'run this from the project root')
else {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies }
  for (const name of ['next', 'react', '@supabase/supabase-js', '@supabase/ssr', 'zod', 'server-only']) {
    if (!deps[name]) bad(`package "${name}" missing`, `npm i ${name}`)
    else if (!existsSync(`node_modules/${name}/package.json`)) bad(`"${name}" listed but not installed`, 'npm install')
    else {
      const v = readJson(`node_modules/${name}/package.json`)?.version
      ok(`${name} ${v}`)
      if (name === 'next' && !String(v).startsWith('15.')) warn(`Next ${v}: this project targets Next 15. Other majors may show errors (Next 16 renames middleware to proxy).`)
    }
  }
}

// 3. Folder layout
if (existsSync('src/app') && existsSync('app')) bad('Both src/app and app exist. Next only reads one.', 'keep one; move the files into it and fix the "@/*" path in tsconfig.json')
else if (existsSync('src/app')) bad('Project uses src/. These files expect the root folder.', 'move lib/, middleware.ts, app/* into src/ and set "@/*": ["./src/*"] in tsconfig.json')
else ok('Uses root app/ folder')
for (const f of ['middleware.ts', 'lib/env.ts', 'lib/pin.ts', 'lib/validation.ts', 'lib/rate-limit.ts', 'lib/supabase/admin.ts', 'lib/supabase/server.ts', 'lib/supabase/browser.ts', 'lib/supabase/middleware.ts', 'app/api/candidate/login/route.ts', 'app/api/credentials/batch/route.ts', 'app/login/page.tsx', 'app/staff/login/page.tsx', 'app/staff/credentials/page.tsx', 'app/exam/[id]/page.tsx', 'app/api/candidate/baseline/route.ts', 'app/api/health/route.ts', 'components/onboarding/Onboarding.tsx', 'lib/media/device-checks.ts', 'supabase/migrations/003_phase3_baseline.sql']) {
  if (!existsSync(f)) bad(`missing file ${f}`)
}
const ts = readJson('tsconfig.json')
if (ts?.compilerOptions?.paths?.['@/*']) ok('tsconfig has "@/*" alias')
else bad('tsconfig.json has no "@/*" path alias', 'add "paths": { "@/*": ["./*"] } under compilerOptions')

// 4. Environment
const envFile = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : null
if (!envFile) bad('.env.local not found', 'copy .env.local.example to .env.local and fill it in')
else {
  const env = Object.fromEntries(envFile.split('\n').filter((l) => l.includes('=') && !l.trim().startsWith('#')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] }))
  const need = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'PIN_PEPPER']
  for (const k of need) {
    if (env[k]) ok(`${k} is set`)
    else bad(`${k} is empty`, 'fill it in .env.local, then restart npm run dev')
  }
  if (env.NEXT_PUBLIC_SUPABASE_URL && !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(env.NEXT_PUBLIC_SUPABASE_URL)) warn('NEXT_PUBLIC_SUPABASE_URL should look like https://abcdefgh.supabase.co (no /rest/v1, no spaces)')
  if (env.PIN_PEPPER && env.PIN_PEPPER.length < 32) bad('PIN_PEPPER is shorter than 32 characters', `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
  const role = (k) => { try { return JSON.parse(Buffer.from(env[k].split('.')[1], 'base64url').toString()).role } catch { return null } }
  const kind = (k) => env[k]?.startsWith('sb_publishable_') ? 'publishable' : env[k]?.startsWith('sb_secret_') ? 'secret' : role(k)
  const a = kind('NEXT_PUBLIC_SUPABASE_ANON_KEY'), s = kind('SUPABASE_SERVICE_ROLE_KEY')
  if (a && !['anon', 'publishable'].includes(a)) bad(`NEXT_PUBLIC_SUPABASE_ANON_KEY looks like a "${a}" key. That is a SECRET.`, 'use the anon / publishable key here')
  if (s && !['service_role', 'secret'].includes(s)) bad(`SUPABASE_SERVICE_ROLE_KEY looks like a "${s}" key`, 'use the service_role / secret key here')
  if (env.NEXT_PUBLIC_SUPABASE_ANON_KEY && env.NEXT_PUBLIC_SUPABASE_ANON_KEY === env.SUPABASE_SERVICE_ROLE_KEY) bad('anon key and service_role key are identical', 'copy the right key for each')
}

// 5. Secrets must not be tracked by git
if (existsSync('.git')) {
  const { execSync } = await import('node:child_process')
  try {
    const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n')
    if (tracked.includes('.env.local')) bad('.env.local is committed to git!', 'git rm --cached .env.local, then rotate every key in it')
    else ok('.env.local is not tracked by git')
  } catch { /* git not installed */ }
}

for (const [s, m] of results) console.log(`${s.padEnd(4)}  ${m}`)
const fails = results.filter(([s]) => s === 'FAIL').length
console.log(fails ? `\n${fails} problem(s) found. Fix the FAIL lines first.` : '\nSetup looks fine. If you still see errors, paste the first error message.')
process.exit(fails ? 1 : 0)
