import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { baselineMeta } from '@/lib/validation'
import { isJpeg, jpegSize } from '@/lib/jpeg'
import { MAX_BASELINE_UPLOADS, MAX_PHOTO_BYTES } from '@/lib/config'

export const runtime = 'nodejs'

const BUCKET = 'baseline-selfies'
const noStore = { 'Cache-Control': 'no-store' }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: noStore })

export async function POST(req: Request) {
  // 1. Read and check the upload
  const form = await req.formData().catch(() => null)
  if (!form) return fail(400, 'Bad upload.')

  const examId = z.string().uuid().safeParse(form.get('examId'))
  if (!examId.success) return fail(400, 'Bad exam.')
  if (form.get('consent') !== 'true') return fail(400, 'You must accept the privacy notice first.')

  let rawMeta: unknown = {}
  try { rawMeta = JSON.parse(String(form.get('meta') ?? '{}')) } catch { return fail(400, 'Bad device info.') }
  const meta = baselineMeta.safeParse(rawMeta)
  if (!meta.success) return fail(400, 'Bad device info.')

  const photo = form.get('photo')
  if (!(photo instanceof File)) return fail(400, 'No photo.')
  if (photo.size < 2_000 || photo.size > MAX_PHOTO_BYTES) return fail(400, 'Photo size is not allowed.')
  const bytes = new Uint8Array(await photo.arrayBuffer())
  const dim = jpegSize(bytes)
  if (!isJpeg(bytes) || !dim || dim.width < 320 || dim.width > 1280 || dim.height < 240 || dim.height > 960) {
    return fail(400, 'Photo must be a JPEG between 320x240 and 1280x960.')
  }

  // 2. Who is this? The cookie must belong to the candidate who owns a credential for this exam.
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return fail(401, 'Please log in again.')

  const admin = createAdminClient()
  const { data: cred } = await admin
    .from('candidate_credentials')
    .select('id, status, expires_at, webcam_baseline_path, baseline_uploads, consented_at')
    .eq('exam_id', examId.data)
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!cred) return fail(404, 'Credential not found. Log in again.')

  // 3. Is a baseline still allowed?
  if (cred.status !== 'unused') return fail(409, 'The exam has started. The baseline photo is locked.')
  if (new Date(cred.expires_at) < new Date()) return fail(403, 'This PIN has expired.')
  if (cred.baseline_uploads >= MAX_BASELINE_UPLOADS) return fail(409, 'Retake limit reached. Ask your proctor to reset it.')
  const { data: exam } = await admin.from('exams').select('status').eq('id', examId.data).maybeSingle()
  if (exam?.status !== 'live') return fail(403, 'This exam is not open.')

  // 4. Save the file, then the database row. Undo the file if the row fails.
  const nextCount = cred.baseline_uploads + 1
  const path = `${cred.id}/baseline-${nextCount}.jpg`
  const { error: upErr } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: false })
  if (upErr) return fail(500, 'Could not save the photo. Try again.')

  const now = new Date().toISOString()
  const { data: updated, error: dbErr } = await admin
    .from('candidate_credentials')
    .update({
      webcam_baseline_path: path,
      baseline_uploads: nextCount,
      baseline_captured_at: now,
      consented_at: cred.consented_at ?? now,
      baseline_meta: meta.data,
    })
    .eq('id', cred.id)
    .eq('baseline_uploads', cred.baseline_uploads) // stops two uploads racing each other
    .select('id')
  if (dbErr || !updated?.length) {
    await admin.storage.from(BUCKET).remove([path])
    return fail(409, 'Please try again.')
  }

  // 5. One photo per candidate: remove the one it replaces
  if (cred.webcam_baseline_path) await admin.storage.from(BUCKET).remove([cred.webcam_baseline_path]).catch(() => {})

  return NextResponse.json({ ok: true, uploadsLeft: MAX_BASELINE_UPLOADS - nextCount }, { headers: noStore })
}
