import { z } from 'zod'

export const MAX_BATCH = 150            // per request
export const MAX_CANDIDATES_PER_EXAM = 150  // keeps you under Supabase's 200 Realtime connections
export const PIN_LENGTH = 6

// Candidate IDs: letters, digits, dot, dash, underscore. Must start with a letter or digit
// (a leading "-" or "=" can turn into a formula when the CSV is opened in Excel).
// Always upper-case so "cs-01" and "CS-01" are the same person.
export const candidateLabel = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9._-]{0,39}$/, 'Use letters, digits, . _ - (max 40, start with a letter or digit)'))

export const pinSchema = z.string().regex(new RegExp(`^\\d{${PIN_LENGTH}}$`), `PIN must be ${PIN_LENGTH} digits`)

export const batchBody = z
  .object({
    examId: z.string().uuid(),
    sharedEmail: z.string().email().max(255),
    candidates: z.array(candidateLabel).min(1).max(MAX_BATCH),
  })
  .refine((v) => new Set(v.candidates).size === v.candidates.length, {
    message: 'Duplicate candidate IDs in the list',
    path: ['candidates'],
  })

export const loginBody = z.object({
  examId: z.string().uuid(),
  candidateLabel,
  pin: pinSchema,
})
