import 'server-only'
import { z } from 'zod'

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  PIN_PEPPER: z.string().min(32, 'PIN_PEPPER must be at least 32 characters'),
})

let cached: z.infer<typeof schema> | null = null

// Read lazily so `next build` works without secrets, but a running server
// fails loudly on the first request if something is missing.
export function getEnv() {
  if (!cached) cached = schema.parse(process.env)
  return cached
}
