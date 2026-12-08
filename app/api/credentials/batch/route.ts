import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generatePin, hashPin } from '@/lib/pin'
import { batchBody, MAX_CANDIDATES_PER_EXAM } from '@/lib/validation'

export const runtime = 'nodejs'

const noStore = { 'Cache-Control': 'no-store' }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: noStore })

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.includes('application/json')) return fail(415, 'Send JSON.')

  // 1. Who is calling? Must be a real, approved recruiter.
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || user.is_anonymous) return fail(401, 'Please sign in.')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!profile || !['recruiter', 'owner'].includes(profile.role)) return fail(403, 'Your account is not approved yet.')

  // 2. Is the input valid?
  const parsed = batchBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? 'Invalid input.')
  const { examId, sharedEmail, candidates } = parsed.data

  // 3. Is this THEIR exam? (RLS already hides other people's exams; we also check explicitly.)
  const { data: exam } = await supabase.from('exams').select('id, status, recruiter_id').eq('id', examId).maybeSingle()
  if (!exam || exam.recruiter_id !== user.id) return fail(404, 'Exam not found.')
  if (exam.status === 'closed') return fail(409, 'This exam is closed.')

  // 4. Stay under the free-tier connection cap.
  const admin = createAdminClient()
  const { count, error: countErr } = await admin
    .from('candidate_credentials').select('id', { count: 'exact', head: true }).eq('exam_id', examId)
  if (countErr) return fail(500, 'Could not create credentials.')
  if ((count ?? 0) + candidates.length > MAX_CANDIDATES_PER_EXAM) {
    return fail(409, `Max ${MAX_CANDIDATES_PER_EXAM} candidates per exam (free-tier limit). This exam already has ${count}.`)
  }

  // 4b. Distinct PINs inside this batch. Only the hash is stored.
  const used = new Set<string>()
  const issued = candidates.map((label) => {
    let pin = generatePin()
    while (used.has(pin)) pin = generatePin()
    used.add(pin)
    return { label, pin }
  })

  const { error } = await admin.from('candidate_credentials').insert(
    issued.map(({ label, pin }) => ({
      exam_id: examId,
      candidate_label: label,
      shared_email: sharedEmail,
      pin_hash: hashPin(examId, label, pin),
    })),
  )
  if (error) {
    if (error.code === '23505') return fail(409, 'One of these candidate IDs already exists for this exam.')
    return fail(500, 'Could not create credentials.')
  }

  // 5. Plain PINs leave the server exactly once, here. Never log them.
  return NextResponse.json(
    { examId, credentials: issued.map(({ label, pin }) => ({ candidateLabel: label, pin })) },
    { headers: noStore },
  )
}
