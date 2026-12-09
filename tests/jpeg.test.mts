import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isJpeg, jpegSize } from '../lib/jpeg.ts'

const a = new Uint8Array(readFileSync(new URL('./fixtures/sample-640x480.jpg', import.meta.url)))
assert(isJpeg(a))
assert.deepEqual(jpegSize(a), { width: 640, height: 480 })
const b = new Uint8Array(readFileSync(new URL('./fixtures/dark-321x241.jpg', import.meta.url)))
assert.deepEqual(jpegSize(b), { width: 321, height: 241 })

// not images / broken images
assert(!isJpeg(new Uint8Array([1, 2, 3, 4, 5, 6])))
assert.equal(jpegSize(new TextEncoder().encode('<html>not an image at all</html>')), null)
assert.equal(jpegSize(a.slice(0, 20)), null, 'truncated before the size header')
assert.equal(jpegSize(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), null, 'zero-length segment does not loop forever')
assert.equal(jpegSize(new Uint8Array(0)), null)
// PNG renamed to .jpg
assert.equal(jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0])), null)
console.log('JPEG TESTS PASSED')
