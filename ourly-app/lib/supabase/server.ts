import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SUPABASE_KEY, SUPABASE_URL, ready } from '../env'

export async function createClient() {
  const store = await cookies() // 먼저 불러야 사람마다 다른 화면으로 만들어진다.
  if (!ready) redirect('/setup')
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        // 화면을 그리는 중에는 쿠키를 쓸 수 없다. 갱신은 proxy.ts가 맡는다.
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)) } catch {}
      },
    },
  })
}

/** 로그인한 사람만 통과. getSession은 위조를 걸러내지 못하므로 쓰지 않는다. */
export async function requireUser(next = '/') {
  const db = await createClient()
  const { data } = await db.auth.getClaims()
  const uid = data?.claims?.sub
  if (!uid) redirect(`/login?next=${encodeURIComponent(next)}`)
  return { db, uid }
}
