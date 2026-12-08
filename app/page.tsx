import Link from 'next/link'

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-3xl font-semibold">CheatShield AI</h1>
      <p className="text-slate-400">Candidates: open the exam link your recruiter sent you.</p>
      <Link href="/staff/login" className="rounded-md border border-slate-700 px-4 py-2 text-sm hover:border-[#00F2FE]">
        Staff login
      </Link>
    </main>
  )
}
