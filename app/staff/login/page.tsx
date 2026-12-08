'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/browser'

export default function StaffLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await createClient().auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) return setError('Invalid email or password.')
    router.push('/staff/credentials')
    router.refresh()
  }

  return (
    <main className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-xl border border-slate-800/60 bg-[#121824] p-6">
        <h1 className="text-xl font-semibold">Staff login</h1>
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required
          className="w-full rounded-md border border-slate-700 bg-[#0B0F17] px-3 py-2" />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required
          className="w-full rounded-md border border-slate-700 bg-[#0B0F17] px-3 py-2" />
        {error && <p role="alert" className="text-sm text-[#EF4444]">{error}</p>}
        <button disabled={busy} className="w-full rounded-md bg-[#00F2FE] py-2 font-medium text-black disabled:opacity-40">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
