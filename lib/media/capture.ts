import { MAX_PHOTO_BYTES, PHOTO_HEIGHT, PHOTO_WIDTH } from '../config'
import { analyzeFrame, type FrameAnalysis } from './frame-quality'

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/** Grabs the current video frame as a 640x480 JPEG under the size limit. The saved image is NOT mirrored. */
export async function captureBaseline(video: HTMLVideoElement): Promise<{ blob: Blob; analysis: FrameAnalysis }> {
  const vw = video.videoWidth
  const vh = video.videoHeight
  if (!vw || !vh) throw new Error('Camera is not ready yet. Wait a second and try again.')

  // Centre-crop to 4:3 so faces are not stretched
  const targetRatio = PHOTO_WIDTH / PHOTO_HEIGHT
  let sw = vw, sh = vh
  if (vw / vh > targetRatio) sw = vh * targetRatio
  else sh = vw / targetRatio
  const sx = (vw - sw) / 2
  const sy = (vh - sh) / 2

  const canvas = document.createElement('canvas')
  canvas.width = PHOTO_WIDTH
  canvas.height = PHOTO_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot capture photos.')
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, PHOTO_WIDTH, PHOTO_HEIGHT)

  // Quality check on a small copy
  const small = document.createElement('canvas')
  small.width = 160
  small.height = 120
  const sctx = small.getContext('2d')
  if (!sctx) throw new Error('This browser cannot capture photos.')
  sctx.drawImage(canvas, 0, 0, 160, 120)
  const analysis = analyzeFrame(sctx.getImageData(0, 0, 160, 120).data, 160, 120)

  for (const q of [0.85, 0.75, 0.65, 0.55, 0.45]) {
    const blob = await toBlob(canvas, q)
    if (blob && blob.size <= MAX_PHOTO_BYTES) return { blob, analysis }
  }
  throw new Error('Photo is too large. Try again in better lighting.')
}
