import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

// Used by the onboarding speed test. Returns nothing private.
export function GET() {
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
