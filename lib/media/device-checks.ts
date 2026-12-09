// Browser-only checks for the onboarding step. Import from client components only.
import { createClient } from '@/lib/supabase/browser'

export type CheckStatus = 'pending' | 'running' | 'pass' | 'warn' | 'fail'
export type CheckResult = { id: string; label: string; status: CheckStatus; detail: string }
export type CameraInfo = { label: string; width: number; height: number; frameRate: number; virtualHint: boolean }
export type MicOutcome = { status: 'pass' | 'silent' | 'fail'; detail: string }
export type Screens = 'single' | 'multiple' | 'unknown'

const VIRTUAL_CAMERA = /(virtual|obs|manycam|xsplit|snap camera|droidcam|iriun|epoccam|splitcam|vcam|nvidia broadcast)/i

export function screenState(): Screens {
  const ext = (window.screen as unknown as { isExtended?: boolean }).isExtended
  if (ext === undefined) return 'unknown'
  return ext ? 'multiple' : 'single'
}

/** Instant checks that need no permission. */
export function browserChecks(): CheckResult[] {
  const r = (id: string, label: string, ok: boolean, passMsg: string, failMsg: string): CheckResult => ({
    id, label, status: ok ? 'pass' : 'fail', detail: ok ? passMsg : failMsg,
  })
  const screens = screenState()
  return [
    r('secure', 'Secure connection', window.isSecureContext, 'HTTPS', 'The page must use HTTPS for the camera to work.'),
    r('media', 'Camera and microphone support', !!navigator.mediaDevices?.getUserMedia, 'Supported', 'Use a recent Chrome, Edge or Firefox on a laptop or desktop.'),
    r('wasm', 'AI engine support (WebAssembly)', typeof WebAssembly === 'object', 'Supported', 'This browser cannot run the AI engine. Update it or use Chrome.'),
    r('fullscreen', 'Full-screen mode', !!document.fullscreenEnabled, 'Supported', 'Full-screen is not available. Use a laptop or desktop browser, not a phone.'),
    {
      id: 'screens', label: 'Single screen',
      status: screens === 'single' ? 'pass' : 'warn',
      detail: screens === 'single' ? 'One screen detected'
        : screens === 'multiple' ? 'More than one screen detected. Disconnect extra monitors. Your proctor will see this.'
        : 'This browser cannot tell. Make sure you use one screen only.',
    },
  ]
}

function describeMediaError(e: unknown, what: 'camera' | 'microphone'): string {
  const name = e instanceof DOMException ? e.name : ''
  switch (name) {
    case 'NotAllowedError': return `${what[0].toUpperCase() + what.slice(1)} access was blocked. Click the lock icon next to the address, allow the ${what}, then retry.`
    case 'NotFoundError': return `No ${what} found. Plug one in and retry.`
    case 'NotReadableError': return `Your ${what} is being used by another app (Zoom, Teams, OBS). Close it and retry.`
    case 'OverconstrainedError': return `Your ${what} cannot meet the required settings.`
    default: return `Could not start the ${what}. Close other apps using it and retry.`
  }
}

export async function openCamera(): Promise<{ stream: MediaStream; info: CameraInfo; result: CheckResult }> {
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      audio: false,
    })
  } catch (e) {
    throw new Error(describeMediaError(e, 'camera'))
  }
  const track = stream.getVideoTracks()[0]
  const s = track.getSettings()
  const info: CameraInfo = {
    label: track.label || 'Unknown camera',
    width: s.width ?? 0,
    height: s.height ?? 0,
    frameRate: Math.round(s.frameRate ?? 0),
    virtualHint: VIRTUAL_CAMERA.test(track.label),
  }
  let status: CheckStatus = 'pass'
  let detail = `${info.label} (${info.width}x${info.height})`
  if (info.virtualHint) { status = 'warn'; detail = `"${info.label}" looks like a virtual camera. Use your real webcam. Your proctor will see this.` }
  else if (info.width < 320 || info.height < 240) { status = 'fail'; detail = `Camera resolution is too low (${info.width}x${info.height}).` }
  else if (info.width < 640) { status = 'warn'; detail = `Low resolution (${info.width}x${info.height}). Video may look rough.` }
  return { stream, info, result: { id: 'camera', label: 'Camera', status, detail } }
}

/** Listens to the microphone and reports a level (0-1). Passes when it hears something. */
export function startMicTest(onLevel: (level: number) => void, timeoutMs = 15000): { done: Promise<MicOutcome>; stop: () => void } {
  let stop = () => {}
  const done = new Promise<MicOutcome>((resolve) => {
    let stream: MediaStream | null = null
    let ctx: AudioContext | null = null
    let raf = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let finished = false

    const finish = (o: MicOutcome) => {
      if (finished) return
      finished = true
      cancelAnimationFrame(raf)
      if (timer) clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      void ctx?.close().catch(() => {})
      resolve(o)
    }
    stop = () => finish({ status: 'fail', detail: 'Stopped' })

    navigator.mediaDevices
      .getUserMedia({ audio: true, video: false })
      .then((s) => {
        if (finished) { s.getTracks().forEach((t) => t.stop()); return }
        stream = s
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        ctx = new AC()
        void ctx.resume()
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 1024
        ctx.createMediaStreamSource(s).connect(analyser)
        const buf = new Float32Array(analyser.fftSize)
        timer = setTimeout(() => finish({ status: 'silent', detail: 'No sound detected. Check that your microphone is not muted.' }), timeoutMs)
        const tick = () => {
          analyser.getFloatTimeDomainData(buf)
          let sq = 0
          for (let i = 0; i < buf.length; i++) sq += buf[i] * buf[i]
          const rms = Math.sqrt(sq / buf.length)
          onLevel(Math.min(1, rms * 8))
          if (rms > 0.02) return finish({ status: 'pass', detail: 'Sound detected' })
          raf = requestAnimationFrame(tick)
        }
        tick()
      })
      .catch((e) => finish({ status: 'fail', detail: describeMediaError(e, 'microphone') }))
  })
  return { done, stop: () => stop() }
}

/** Round trip to our own server, 3 times. */
export async function testLatency(): Promise<CheckResult> {
  const times: number[] = []
  try {
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now()
      const res = await fetch('/api/health', { cache: 'no-store' })
      if (!res.ok) throw new Error('bad status')
      times.push(performance.now() - t0)
    }
  } catch {
    return { id: 'latency', label: 'Server speed', status: 'fail', detail: 'Cannot reach the exam server. Check your internet.' }
  }
  times.sort((a, b) => a - b)
  const ms = Math.round(times[1])
  return { id: 'latency', label: 'Server speed', status: ms > 800 ? 'warn' : 'pass', detail: ms > 800 ? `Slow connection (${ms} ms).` : `${ms} ms` }
}

/** Proctor alerts use a live WebSocket. School and office networks sometimes block it. */
export async function testRealtime(timeoutMs = 8000): Promise<CheckResult> {
  const label = 'Live connection to proctor'
  const supabase = createClient()
  const channel = supabase.channel(`diag-${crypto.randomUUID()}`)
  const outcome = await new Promise<string>((resolve) => {
    const timer = setTimeout(() => resolve('TIMED_OUT'), timeoutMs)
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        clearTimeout(timer)
        resolve(status)
      }
    })
  })
  await supabase.removeChannel(channel)
  supabase.realtime.disconnect()
  return outcome === 'SUBSCRIBED'
    ? { id: 'realtime', label, status: 'pass', detail: 'Connected' }
    : { id: 'realtime', label, status: 'fail', detail: 'Could not open a live connection. Your network may block WebSockets. Try another network.' }
}
