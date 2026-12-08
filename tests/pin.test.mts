import assert from 'node:assert/strict'
process.env.PIN_PEPPER = 'a'.repeat(48)
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://x.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'k'.repeat(30)
process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'.repeat(30)
const { generatePin, hashPin, safeEqualHex, DUMMY_HASH, hashIp } = await import('../lib/pin.ts')
const v = await import('../lib/validation.ts')

// PIN generation
const pins = Array.from({ length: 20000 }, generatePin)
assert(pins.every((p) => /^\d{6}$/.test(p)), 'all PINs are 6 digits')
assert(pins.some((p) => p.startsWith('0')), 'leading zeros are kept')
assert(new Set(pins).size > 19000, 'PINs are well spread')
const firstDigit = Array(10).fill(0); pins.forEach((p) => firstDigit[+p[0]]++)
assert(Math.min(...firstDigit) > 1700 && Math.max(...firstDigit) < 2300, 'first digit roughly even: ' + firstDigit)

// Hashing
const E = '11111111-1111-4111-8111-111111111111', E2 = '22222222-2222-4222-8222-222222222222'
const h = hashPin(E, 'CS-1', '123456')
assert.equal(h, hashPin(E, 'CS-1', '123456'))
assert.notEqual(h, hashPin(E, 'CS-1', '123457'))
assert.notEqual(h, hashPin(E, 'CS-2', '123456'))
assert.notEqual(h, hashPin(E2, 'CS-1', '123456'))
assert.equal(h.length, 64)
assert(safeEqualHex(h, h)); assert(!safeEqualHex(h, DUMMY_HASH)); assert(!safeEqualHex(h, 'zz')); assert(!safeEqualHex('', ''))
assert.equal(hashIp('1.2.3.4').length, 32)

// Validation
assert.equal(v.candidateLabel.parse('  cs-01 '), 'CS-01')
for (const bad of ['=1+1', '-x', '', ' ', 'a b', 'A'.repeat(41), 'x;y', '@cmd']) assert(!v.candidateLabel.safeParse(bad).success, 'rejects ' + bad)
assert(v.pinSchema.safeParse('004217').success)
for (const bad of ['12345', '1234567', 'abcdef', '12 456', '']) assert(!v.pinSchema.safeParse(bad).success, 'rejects pin ' + bad)
const ok = { examId: E, sharedEmail: 'exam@x.com', candidates: ['a1', 'a2'] }
assert(v.batchBody.safeParse(ok).success)
assert(!v.batchBody.safeParse({ ...ok, candidates: ['a1', 'A1'] }).success, 'duplicates after upper-casing rejected')
assert(!v.batchBody.safeParse({ ...ok, candidates: [] }).success)
assert(!v.batchBody.safeParse({ ...ok, candidates: Array.from({ length: 151 }, (_, i) => 'C' + i) }).success)
assert(!v.batchBody.safeParse({ ...ok, examId: 'nope' }).success)
assert(v.loginBody.safeParse({ examId: E, candidateLabel: 'cs-1', pin: '000001' }).success)
console.log('ALL PIN + VALIDATION TESTS PASSED')
