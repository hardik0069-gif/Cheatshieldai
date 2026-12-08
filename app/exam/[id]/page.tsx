import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Placeholder. Phase 3 (onboarding) and Phase 5 (exam player) replace this page.
export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/login?exam=${id}`)

  // RLS only lets this user see their own credential row.
  const { data: cred } = await supabase
    .from('candidate_credentials')
    .select('candidate_label, status')
    .eq('exam_id', id)
    .eq('auth_user_id', user.id)
    .maybeSingle()
  if (!cred) redirect(`/login?exam=${id}`)

  const { data: exam } = await supabase.from('exams').select('title, duration_minutes').eq('id', id).maybeSingle()

  return (
    <main className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-6">
      <div className="rounded-xl border border-slate-800/60 bg-[#121824] p-6 text-center">
        <p className="text-[#10B981]">Logged in as {cred.candidate_label}</p>
        <h1 className="mt-2 text-xl font-semibold">{exam?.title}</h1>
        <p className="mt-1 text-sm text-slate-400">{exam?.duration_minutes} minutes. Hardware check comes in Phase 3.</p>
      </div>
    </main>
  )
}
