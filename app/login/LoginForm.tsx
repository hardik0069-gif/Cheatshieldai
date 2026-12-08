'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginForm({ examId }: { examId: string }) {
  const router = useRouter()
  const [candidateLabel, setCandidateLabel] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/candidate/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId, candidateLabel, pin }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(body.error ?? 'Something went wrong.')
        setPin('')
        return
      }
      router.push(body.redirectTo)
      router.refresh()
    } catch {
      setError('Network error. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      <label className="block text-sm">
        Candidate ID
        <input
          value={candidateLabel}
          onChange={(e) => setCandidateLabel(e.target.value)}
          autoComplete="off"
          required
          className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B0F17] px-3 py-2 uppercase outline-none focus:border-[#00F2FE]"
        />
      </label>
      <label className="block text-sm">
        6-digit PIN
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="off"
          required
          className="mt-1 w-full rounded-md border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono tracking-[0.4em] outline-none focus:border-[#00F2FE]"
        />
      </label>
      {error && <p role="alert" className="text-sm text-[#EF4444]">{error}</p>}
      <button
        disabled={busy || pin.length !== 6 || !candidateLabel.trim()}
        className="w-full rounded-md bg-[#00F2FE] py-2 font-medium text-black disabled:opacity-40"
      >
        {busy ? 'Checking…' : 'Continue'}
      </button>
    </form>
  )
}
