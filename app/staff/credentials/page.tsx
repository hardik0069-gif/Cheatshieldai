import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BatchForm from './BatchForm'

export default async function CredentialsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || user.is_anonymous) redirect('/staff/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const approved = !!profile && ['recruiter', 'owner'].includes(profile.role)

  const { data: exams } = approved
    ? await supabase.from('exams').select('id, title, status').eq('recruiter_id', user.id).order('created_at', { ascending: false })
    : { data: [] }

  return (
    <main className="min-h-screen bg-[#0B0F17] text-slate-100 p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-semibold">Batch credential generator</h1>
        {!approved ? (
          <p className="text-amber-400">Your account is waiting for owner approval.</p>
        ) : !exams?.length ? (
          <p className="text-slate-400">You have no exams yet. Create one first.</p>
        ) : (
          <BatchForm exams={exams} />
        )}
      </div>
    </main>
  )
}
