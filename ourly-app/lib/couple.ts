import { redirect } from 'next/navigation'
import { requireUser } from './supabase/server'

export type Profile = { id: string; nickname: string; birthday: string | null; character_key: string }
export type Couple = { id: string; status: 'waiting' | 'active' | 'ended'; rep_id: string | null; since: string | null }

/** 화면에 필요한 우리 정보. 볼 수 있는 범위는 데이터베이스가 정한다. */
export async function loadUs(next = '/') {
  const { db, uid } = await requireUser(next)
  const [{ data: profiles, error }, { data: member, error: e2 }] = await Promise.all([
    db.from('profiles').select('id, nickname, birthday, character_key'),
    db.from('couple_members').select('couples(id, status, rep_id, since)').eq('user_id', uid).is('left_at', null).maybeSingle()])
  if (error) throw new Error('profiles')
  const list = (profiles ?? []) as Profile[]
  const me = list.find(p => p.id === uid)
  if (!me) redirect(`/onboarding?next=${encodeURIComponent(next)}`)
  if (e2) throw new Error('couple')
  const couple = (member?.couples ?? null) as unknown as Couple | null
  return { db, uid, me, partner: list.find(p => p.id !== uid) ?? null, couple }
}
