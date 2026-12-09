// Checks a webcam frame for basic problems. Pure maths, no browser APIs, easy to test.
// It does NOT check that a face is present. That needs the Phase 4 AI model.

export type Issue = {
  code: 'blank' | 'too_dark' | 'dim' | 'too_bright' | 'bright' | 'blurry'
  severity: 'block' | 'warn'
  message: string
}
export type FrameAnalysis = { brightness: number; contrast: number; sharpness: number; issues: Issue[]; ok: boolean }

// Brightness is 0-255. These numbers are sensible starting points, not calibrated on real webcams.
export const THRESHOLDS = {
  blankContrast: 8,     // almost no variation = covered lens or empty wall
  tooDark: 40,
  dim: 70,
  bright: 200,
  tooBright: 230,
  blurry: 10,           // variance of the Laplacian on a 160x120 frame. Rough. Warning only.
}

export function analyzeFrame(rgba: ArrayLike<number>, width: number, height: number): FrameAnalysis {
  const n = width * height
  const gray = new Float32Array(n)
  let sum = 0
  for (let i = 0; i < n; i++) {
    const g = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]
    gray[i] = g
    sum += g
  }
  const brightness = sum / n

  let varSum = 0
  for (let i = 0; i < n; i++) varSum += (gray[i] - brightness) ** 2
  const contrast = Math.sqrt(varSum / n)

  // Laplacian variance: edges give big values, blur gives small ones
  let lapSum = 0, lapSq = 0, count = 0
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const lap = gray[i - 1] + gray[i + 1] + gray[i - width] + gray[i + width] - 4 * gray[i]
      lapSum += lap
      lapSq += lap * lap
      count++
    }
  }
  const sharpness = count ? lapSq / count - (lapSum / count) ** 2 : 0

  const t = THRESHOLDS
  const issues: Issue[] = []
  if (contrast < t.blankContrast) issues.push({ code: 'blank', severity: 'block', message: 'The camera image is blank or flat. Uncover the lens and face the camera.' })
  if (brightness < t.tooDark) issues.push({ code: 'too_dark', severity: 'block', message: 'Too dark. Turn on a light in front of you.' })
  else if (brightness < t.dim) issues.push({ code: 'dim', severity: 'warn', message: 'A bit dark. More light on your face will help the proctor.' })
  if (brightness > t.tooBright) issues.push({ code: 'too_bright', severity: 'block', message: 'Too bright. Move away from the window or lamp behind you.' })
  else if (brightness > t.bright) issues.push({ code: 'bright', severity: 'warn', message: 'Very bright. Avoid a light shining straight into the camera.' })
  if (contrast >= t.blankContrast && sharpness < t.blurry) issues.push({ code: 'blurry', severity: 'warn', message: 'The photo looks blurry. Clean the lens and hold still.' })

  return { brightness, contrast, sharpness, issues, ok: !issues.some((i) => i.severity === 'block') }
}
