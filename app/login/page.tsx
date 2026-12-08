import { z } from 'zod'
import LoginForm from './LoginForm'

export default async function CandidateLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>
}) {
  const { exam } = await searchParams
  const examId = z.string().uuid().safeParse(exam)

  return (
    <main className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-slate-800/60 bg-[#121824] p-6">
        <h1 className="text-xl font-semibold">Candidate login</h1>
        {examId.success ? (
          <LoginForm examId={examId.data} />
        ) : (
          <p className="mt-4 text-sm text-amber-400">
            This link is missing the exam. Open the exact link your recruiter sent you.
          </p>
        )}
      </div>
    </main>
  )
}
