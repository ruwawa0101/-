import { redirect } from 'next/navigation'
import { TERMS_DATE } from './legal'
import { requireUser } from './supabase/server'

export type Profile = { id: string; nickname: string; birthday: string | null; character_key: string }
export type Couple = { id: string; status: 'waiting' | 'active' | 'ended'; rep_id: string | null; since: string | null; name: string; wed?: string | null; main_day?: 'since' | 'wed' }

/** 화면에 필요한 우리 정보. 볼 수 있는 범위는 데이터베이스가 정한다. */
export async function loadUs(next = '/') {
  const { db, uid } = await requireUser(next)
  const [{ data: profiles, error }, { data: member, error: e2 }, { data: agreed, error: e3 }] = await Promise.all([
    db.from('profiles').select('id, nickname, birthday, character_key'),
    db.from('couple_members').select('couples(*)').eq('user_id', uid).is('left_at', null).maybeSingle(),
    db.from('agreements').select('way, version, location_at, marketing_at').maybeSingle()])
  if (e3) throw new Error('agreements')
  if (!agreed || agreed.version < TERMS_DATE) redirect(`/welcome?next=${encodeURIComponent(next)}`)
  if (error) throw new Error('profiles')
  const list = (profiles ?? []) as Profile[]
  const me = list.find(p => p.id === uid)
  if (!me) redirect(`/onboarding?next=${encodeURIComponent(next)}`)
  if (e2) throw new Error('couple')
  const couple = (member?.couples ?? null) as unknown as Couple | null
  return { db, uid, me, partner: list.find(p => p.id !== uid) ?? null, couple, way: agreed.way as 'solo' | 'duo', located: !!agreed.location_at, news: !!agreed.marketing_at }
}
