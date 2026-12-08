import 'server-only'
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { getEnv } from './env'
import { PIN_LENGTH } from './validation'

/** Cryptographically random PIN, zero-padded ("004217"). Never use Math.random for this. */
export function generatePin(): string {
  return randomInt(0, 10 ** PIN_LENGTH).toString().padStart(PIN_LENGTH, '0')
}

/**
 * Keyed hash (HMAC-SHA256). The exam and candidate are part of the input, so the
 * same PIN gives a different hash for every candidate. The secret (PIN_PEPPER) is
 * what stops someone with a database leak from trying all 1,000,000 PINs offline.
 */
export function hashPin(examId: string, label: string, pin: string): string {
  return createHmac('sha256', getEnv().PIN_PEPPER).update(`pin|${examId}|${label}|${pin}`).digest('hex')
}

/** Hash used when the candidate ID does not exist, so timing does not reveal valid IDs. */
export const DUMMY_HASH = '0'.repeat(64)

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex')
  const bb = Buffer.from(b, 'hex')
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb)
}

/** We store a hash of the IP, not the IP itself. */
export function hashIp(ip: string): string {
  return createHmac('sha256', getEnv().PIN_PEPPER).update(`ip|${ip}`).digest('hex').slice(0, 32)
}
