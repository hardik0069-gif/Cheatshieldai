import assert from 'node:assert/strict'
import { analyzeFrame } from '../lib/media/frame-quality.ts'

const W = 160, H = 120
const make = (fn: (x: number, y: number) => [number, number, number]) => {
  const d = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [r, g, b] = fn(x, y); const i = (y * W + x) * 4
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255
  }
  return d
}
const codes = (d: Uint8ClampedArray) => analyzeFrame(d, W, H).issues.map((i) => i.code)

// covered lens: black
let r = analyzeFrame(make(() => [0, 0, 0]), W, H)
assert(!r.ok); assert(codes(make(() => [0, 0, 0])).includes('blank')); assert(codes(make(() => [0, 0, 0])).includes('too_dark'))
// white-out
assert(!analyzeFrame(make(() => [255, 255, 255]), W, H).ok)
// flat mid-grey wall: nothing in view -> blocked
assert(!analyzeFrame(make(() => [128, 128, 128]), W, H).ok)
// healthy: textured, mid brightness (checker with soft values)
const healthy = make((x, y) => { const v = 110 + ((x >> 3) + (y >> 3)) % 2 * 60; return [v, v, v] })
r = analyzeFrame(healthy, W, H)
assert(r.ok, JSON.stringify(r.issues)); assert.equal(r.issues.length, 0, JSON.stringify(r.issues))
// dim but usable: warn, not block
const dim = make((x, y) => { const v = 40 + ((x >> 3) + (y >> 3)) % 2 * 40; return [v, v, v] })
r = analyzeFrame(dim, W, H); assert(r.ok); assert(codes(dim).includes('dim'))
// smooth gradient: contrast OK but no edges -> blurry warning only
const smooth = make((x) => { const v = 70 + x; return [v, v, v] })
r = analyzeFrame(smooth, W, H); assert(r.ok); assert(codes(smooth).includes('blurry'), 'smooth image flagged as blurry')
// sharp noise is never "blurry"
const noise = make(() => { const v = 60 + Math.floor(Math.random() * 140); return [v, v, v] })
assert(!codes(noise).includes('blurry'))
// numbers are sane
assert(Math.abs(analyzeFrame(make(() => [100, 100, 100]), W, H).brightness - 100) < 0.5)
console.log('FRAME QUALITY TESTS PASSED')
