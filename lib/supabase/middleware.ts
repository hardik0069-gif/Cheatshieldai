import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/** Refreshes the login cookie on every request and redirects people who are not logged in. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    },
  )

  const { data: { user } } = await supabase.auth.getUser()
  const path = request.nextUrl.pathname

  // Staff pages: need a real (non-anonymous) account. Real permission checks stay in RLS.
  if (path.startsWith('/staff') && !path.startsWith('/staff/login')) {
    if (!user || user.is_anonymous) {
      const url = request.nextUrl.clone()
      url.pathname = '/staff/login'
      url.search = ''
      return NextResponse.redirect(url)
    }
  }

  // Exam pages: need any session. The page itself checks it is THIS candidate's exam.
  if (path.startsWith('/exam/') && !user) {
    const url = request.nextUrl.clone()
    const examId = path.split('/')[2] ?? ''
    url.pathname = '/login'
    url.search = `?exam=${encodeURIComponent(examId)}`
    return NextResponse.redirect(url)
  }

  return response
}
