'use client'

import { useState } from 'react'

type Exam = { id: string; title: string; status: string }
type Issued = { candidateLabel: string; pin: string }

export default function BatchForm({ exams }: { exams: Exam[] }) {
  const [examId, setExamId] = useState(exams[0].id)
  const [sharedEmail, setSharedEmail] = useState('')
  const [raw, setRaw] = useState('')
  const [issued, setIssued] = useState<Issued[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const candidates = raw.split('\n').map((s) => s.trim()).filter(Boolean)
    const res = await fetch('/api/credentials/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ examId, sharedEmail, candidates }),
    })
    const body = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return setError(body.error ?? 'Something went wrong.')
    setIssued(body.credentials)
    setRaw('')
  }

  function downloadCsv() {
    if (!issued) return
    const link = `${window.location.origin}/login?exam=${examId}`
    const rows = ['candidate_id,pin,login_link', ...issued.map((c) => `${c.candidateLabel},${c.pin},${link}`)]
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'credentials.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-slate-800/60 bg-[#121824] p-5">
        <select value={examId} onChange={(e) => setExamId(e.target.value)}
          className="w-full rounded-md border border-slate-700 bg-[#0B0F17] px-3 py-2">
          {exams.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.status})</option>)}
        </select>
        <input type="email" placeholder="Shared login email shown on the credential sheet" value={sharedEmail}
          onChange={(e) => setSharedEmail(e.target.value)} required
          className="w-full rounded-md border border-slate-700 bg-[#0B0F17] px-3 py-2" />
        <textarea rows={8} placeholder={'One candidate ID per line\nCS-001\nCS-002'} value={raw}
          onChange={(e) => setRaw(e.target.value)} required
          className="w-full rounded-md border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm" />
        {error && <p role="alert" className="text-sm text-[#EF4444]">{error}</p>}
        <button disabled={busy} className="rounded-md bg-[#00F2FE] px-4 py-2 font-medium text-black disabled:opacity-40">
          {busy ? 'Generating…' : 'Generate PINs'}
        </button>
      </form>

      {issued && (
        <div className="space-y-3 rounded-xl border border-amber-500/40 bg-[#121824] p-5">
          <p className="text-sm text-amber-400">
            Save these now. PINs are shown once. Only a hash is stored, so they cannot be recovered. Closing this page loses them.
          </p>
          <button onClick={downloadCsv} className="rounded-md border border-slate-600 px-3 py-1 text-sm">Download CSV</button>
          <table className="w-full text-left font-mono text-sm">
            <thead className="text-slate-400"><tr><th>Candidate ID</th><th>PIN</th></tr></thead>
            <tbody>{issued.map((c) => <tr key={c.candidateLabel}><td>{c.candidateLabel}</td><td>{c.pin}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}
