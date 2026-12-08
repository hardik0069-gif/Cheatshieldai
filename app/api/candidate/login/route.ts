import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { DUMMY_HASH, hashIp, hashPin, safeEqualHex } from '@/lib/pin'
import { markSuccess, startAttempt } from '@/lib/rate-limit'
import { loginBody } from '@/lib/validation'

export const runtime = 'nodejs'

const noStore = { 'Cache-Control': 'no-store' }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: noStore })
// Same message for "no such ID" and "wrong PIN", so nobody can learn which IDs exist.
const BAD = () => fail(401, 'Invalid ID or PIN.')

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.includes('application/json')) return fail(415, 'Send JSON.')

  const parsed = loginBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return BAD()
  const { examId, candidateLabel, pin } = parsed.data

  // Vercel sets x-forwarded-for itself, so the first value can be trusted there.
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const ipHash = hashIp(ip)

  // 1. Rate limit BEFORE touching the PIN.
  let attempt
  try {
    attempt = await startAttempt(examId, candidateLabel, ipHash)
  } catch {
    return fail(503, 'Login is temporarily unavailable. Try again.')
  }
  if (attempt.lockedOut) return fail(429, 'Too many attempts. Wait 15 minutes or ask your proctor.')

  // 2. Check the PIN. Always do one hash compare, even for unknown IDs.
  const admin = createAdminClient()
  const { data: cred } = await admin
    .from('candidate_credentials')
    .select('id, exam_id, pin_hash, status, expires_at, auth_user_id')
    .eq('exam_id', examId)
    .eq('candidate_label', candidateLabel)
    .maybeSingle()

  const matches = safeEqualHex(hashPin(examId, candidateLabel, pin), cred?.pin_hash ?? DUMMY_HASH)
  if (!cred || !matches) return BAD()

  // 3. PIN is right. Is this credential still usable?
  if (cred.status === 'completed') return fail(403, 'This exam was already submitted.')
  if (new Date(cred.expires_at) < new Date()) return fail(403, 'This PIN has expired. Ask your recruiter for a new one.')

  const { data: exam } = await admin.from('exams').select('status').eq('id', examId).maybeSingle()
  if (exam?.status !== 'live') return fail(403, 'This exam is not open yet.')

  // 4. Give this browser its own anonymous Supabase user (this sets the session cookie).
  const supabase = await createClient()
  const { data: signIn, error: signInErr } = await supabase.auth.signInAnonymously()
  if (signInErr || !signIn.user) return fail(503, 'Could not start your session. Try again in a minute.')
  const newUserId = signIn.user.id

  // 5. Link the credential to that user. RLS uses this link to decide what the candidate can see.
  //    Latest login wins: the old device loses access the moment this changes.
  const { error: linkErr } = await admin
    .from('candidate_credentials').update({ auth_user_id: newUserId }).eq('id', cred.id)
  if (linkErr) {
    await admin.auth.admin.deleteUser(newUserId)
    await supabase.auth.signOut()
    return fail(500, 'Could not start your session. Try again.')
  }
  if (cred.auth_user_id && cred.auth_user_id !== newUserId) {
    await admin.auth.admin.deleteUser(cred.auth_user_id).catch(() => {}) // best effort cleanup
  }

  await markSuccess(attempt.attemptId, cred.id)
  return NextResponse.json({ ok: true, redirectTo: `/exam/${examId}` }, { headers: noStore })
}
