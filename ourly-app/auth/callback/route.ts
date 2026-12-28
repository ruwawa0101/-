import { NextResponse, type NextRequest } from 'next/server'
import { SITE_URL } from '@/lib/env'
import { safeNext } from '@/lib/safe-next'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, code = q.get('code'), next = safeNext(q.get('next'))
  if (code) {
    const db = await createClient()
    const { error } = await db.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(next, SITE_URL))
  }
  return NextResponse.redirect(new URL(`/login?error=1&next=${encodeURIComponent(next)}`, SITE_URL))
}
