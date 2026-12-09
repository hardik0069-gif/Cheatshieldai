import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ShaderBackground from '@/components/ShaderBackground'
import Onboarding from '@/components/onboarding/Onboarding'
import { MAX_BASELINE_UPLOADS } from '@/lib/config'

// Phase 3: onboarding (notice, device check, photo). Phase 5 adds the exam player after "Ready".
export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/login?exam=${id}`)

  // RLS only lets this user see their own credential row.
  const { data: cred, error } = await supabase
    .from('candidate_credentials')
    .select('candidate_label, status, webcam_baseline_path, baseline_uploads, consented_at')
    .eq('exam_id', id)
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (error) {
    // Almost always: migration 003 has not been run yet.
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="max-w-md text-sm text-[#EF4444]">
          The database is not up to date ({error.message}). Run supabase/migrations/003_phase3_baseline.sql.
        </p>
      </main>
    )
  }
  if (!cred) redirect(`/login?exam=${id}`)

  if (cred.status === 'completed') {
    return <main className="flex min-h-screen items-center justify-center p-6"><p>This exam was already submitted.</p></main>
  }

  const { data: exam } = await supabase.from('exams').select('title, duration_minutes').eq('id', id).maybeSingle()

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <ShaderBackground />
      <Onboarding
        examId={id}
        candidateLabel={cred.candidate_label}
        examTitle={exam?.title ?? 'Exam'}
        durationMinutes={exam?.duration_minutes ?? 0}
        hasBaseline={!!cred.webcam_baseline_path}
        alreadyConsented={!!cred.consented_at}
        uploadsLeft={Math.max(0, MAX_BASELINE_UPLOADS - cred.baseline_uploads)}
      />
    </main>
  )
}
