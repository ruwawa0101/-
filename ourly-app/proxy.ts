import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { SUPABASE_KEY, SUPABASE_URL, ready } from './lib/env'

/** 요청이 들어올 때마다 로그인 상태를 새로 고친다. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  if (!ready) return response
  const db = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v))
      },
    },
  })
  await db.auth.getClaims()
  return response
}

export const config = { matcher: ['/((?!_next/static|_next/image|api/push|characters/|.*\\.(?:png|webp|ico|webmanifest|js|json|svg)$).*)'] }
