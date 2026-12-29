import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'
import { notes, type Load } from '@/lib/alerts'
import { today } from '@/lib/dates'
import { ready, SUPABASE_KEY, SUPABASE_URL } from '@/lib/env'
import { CONTACT } from '@/lib/legal'

export const runtime = 'nodejs'
export const maxDuration = 60
/** 데이터베이스가 1분마다 부른다. 한 번만 쓸 수 있는 번호가 맞아야 내용을 받을 수 있어서, 남이 불러도 아무 일도 일어나지 않는다. */
export async function POST(req: Request) {
  const { id, token } = await req.json().catch(() => ({})) as { id?: string; token?: string }
  if (!ready || !/^[0-9a-f-]{36}$/.test(String(id)) || !/^[0-9a-f]{64}$/.test(String(token))) return new Response(null, { status: 404 })
  const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data } = await db.rpc('take_push', { batch: id, token })
  if (!data) return new Response(null, { status: 404 })
  const { public_key: publicKey, private_key: privateKey, load } = data as { public_key: string; private_key: string; load: Load[] }
  const now = today(), dead = new Set<string>(), jobs = load.flatMap(l => notes(l, now).flatMap(n => l.subs.map(s => ({ s, n }))))
  const send = async ({ s, n }: typeof jobs[number]) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(n), { vapidDetails: { subject: `mailto:${CONTACT}`, publicKey, privateKey }, TTL: 86400, timeout: 10000 }) }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) dead.add(s.id) } // 앱을 지웠거나 알림을 끈 휴대폰
  }
  for (let i = 0; i < jobs.length; i += 20) await Promise.all(jobs.slice(i, i + 20).map(send))
  await db.rpc('finish_push', { batch: id, token, dead: [...dead] })
  return Response.json({ sent: jobs.length })
}
