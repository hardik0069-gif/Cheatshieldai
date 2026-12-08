import 'server-only'
import { createAdminClient } from './supabase/admin'

const WINDOW_MINUTES = 15
const MAX_FAILS_PER_CANDIDATE = 5   // main defence: 5 guesses per person per 15 min
const MAX_FAILS_PER_IP = 30         // high, because a whole exam hall may share one IP

/**
 * Record the attempt FIRST (as a failure), then count. This way 50 guesses sent at
 * the same moment all count, instead of all passing a "check then insert" race.
 * Call markSuccess() if the PIN turns out to be right.
 */
export async function startAttempt(examId: string, label: string, ipHash: string) {
  const admin = createAdminClient()

  const { data, error } = await admin
    .from('login_attempts')
    .insert({ exam_id: examId, candidate_label: label, ip_hash: ipHash, succeeded: false })
    .select('id')
    .single()
  if (error || !data) throw new Error('Could not record login attempt') // fail closed

  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString()
  const base = () =>
    admin.from('login_attempts').select('id', { count: 'exact', head: true })
      .eq('exam_id', examId).eq('succeeded', false).gte('attempted_at', since)

  const [byCandidate, byIp] = await Promise.all([
    base().eq('candidate_label', label),
    base().eq('ip_hash', ipHash),
  ])
  if (byCandidate.error || byIp.error) throw new Error('Could not check login attempts') // fail closed

  const lockedOut =
    (byCandidate.count ?? 0) > MAX_FAILS_PER_CANDIDATE || (byIp.count ?? 0) > MAX_FAILS_PER_IP

  return { attemptId: data.id as number, lockedOut }
}

export async function markSuccess(attemptId: number, credentialId: string) {
  const admin = createAdminClient()
  await admin.from('login_attempts').update({ succeeded: true, credential_id: credentialId }).eq('id', attemptId)
}
