'use server'
import { revalidatePath } from 'next/cache'
import type { State } from '../actions'
import { today } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { mapLink, type Similar } from '@/lib/place'
import { requireUser } from '@/lib/supabase/server'

const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)
const bad: State = { error: '찾을 수 없어요. 새로고침해주세요.' }

export async function setSaved(id: string, on: boolean): Promise<State> {
  if (!isId(id)) return bad
  const { db, uid } = await requireUser('/map')
  const { error } = on ? await db.from('saves').insert({ place_id: id }) : await db.from('saves').delete().eq('place_id', id).eq('user_id', uid)
  if (error && error.code !== '23505') return { error: errorText(error) }
  return { ok: on ? '저장했어요.' : '저장을 취소했어요.' }
}

/** 방문일을 적거나(날짜) 지운다(빈 값). 내 방문일만 바꾼다. */
export async function setVisit(id: string, date: string): Promise<State> {
  if (!isId(id) || (date && !isDate(date))) return bad
  if (date > today()) return { error: '오늘이나 이전 날짜를 골라주세요.' }
  const { db, uid } = await requireUser('/map')
  if (!date) {
    const { error } = await db.from('visits').delete().eq('place_id', id).eq('user_id', uid)
    return error ? { error: errorText(error) } : { ok: '방문일을 지웠어요.' }
  }
  const { data, error } = await db.from('visits').update({ visited_on: date }).eq('place_id', id).eq('user_id', uid).select('place_id')
  if (error) return { error: errorText(error) }
  if (!data.length) {
    const { error: e } = await db.from('visits').insert({ place_id: id, visited_on: date })
    if (e) return { error: errorText(e) }
  }
  return { ok: '방문일을 적었어요.' }
}

export type NewPlace = { name: string; category: string; lat: number; lng: number; link: string; starts: string; ends: string; address: string; different: boolean }
export type Registered = State & { id?: string; similar?: Similar[] }
export async function registerPlace(p: NewPlace): Promise<Registered> {
  const name = String(p.name ?? '').trim(), link = mapLink(String(p.link ?? '')), { lat, lng } = p
  if (!name || [...name].length > 40) return { error: '이름은 1~40자로 적어주세요.' }
  if (typeof p.category !== 'string' || !p.category) return { error: '종류를 골라주세요.' }
  if (link === null) return { error: '네이버 지도나 카카오맵 링크만 넣을 수 있어요.' }
  if (!(lat >= 32 && lat <= 39.5 && lng >= 124 && lng <= 132.5)) return { error: '지도에서 위치를 맞춰주세요.' }
  const starts = p.starts || null, ends = p.ends || null
  if ((starts && !isDate(starts)) || (ends && !isDate(ends))) return { error: '날짜를 확인해주세요.' }
  if (starts && ends && ends < starts) return { error: '끝나는 날이 시작하는 날보다 빨라요.' }
  if (ends && ends < today()) return { error: '이미 끝난 기간이에요.' }
  const { db } = await requireUser('/map')
  const { data, error } = await db.rpc('register_place', { name, category: p.category, lat, lng, link, starts_on: starts, ends_on: ends, address: String(p.address ?? '').slice(0, 120), different: p.different === true })
  if (error && ['similar', 'same_link'].includes(error.message)) {
    const found = await db.rpc('similar_places', { name, lat, lng, link })
    return { error: errorText(error), similar: (found.data ?? []) as Similar[] }
  }
  return error ? { error: errorText(error) } : { ok: '우리 지도에 추가했어요.', id: data as string }
}

/** 내가 등록한 장소를 지운다. 다른 회원이 쓰고 있으면 우리 지도에서만 뺀다. */
export async function deletePlace(id: string): Promise<State> {
  if (!isId(id)) return bad
  const { db } = await requireUser('/map')
  const { data, error } = await db.rpc('delete_place', { place: id })
  if (error) return { error: errorText(error) }
  revalidatePath('/', 'layout')
  return { ok: data === 'left' ? '다른 회원도 저장한 곳이라 우리 지도에서만 지웠어요.' : '장소를 지웠어요.' }
}

export async function publish(id: string, on: boolean): Promise<State> {
  if (!isId(id)) return bad
  const { db } = await requireUser('/map')
  const { data, error } = await db.rpc(on ? 'publish_place' : 'unpublish_place', { place: id })
  if (error) return { error: errorText(error) }
  return { ok: !on ? '공개를 내렸어요.' : data === 'waiting' ? '대표자가 승인하면 공개돼요.' : '모두에게 공개했어요.' }
}

export async function answerPublish(_: State, f: FormData): Promise<State> {
  const id = f.get('id')
  if (!isId(id)) return bad
  const { db } = await requireUser('/map')
  const { error } = await db.rpc('answer_publish', { request: id, agree: f.get('agree') === 'yes' })
  revalidatePath('/map')
  return error ? { error: errorText(error) } : {}
}

export async function report(id: string, kind: 'closed' | 'wrong' | 'duplicate', sameAs?: string): Promise<State> {
  if (!isId(id) || !['closed', 'wrong', 'duplicate'].includes(kind) || (kind === 'duplicate') !== isId(sameAs)) return bad
  const { db } = await requireUser('/map')
  const { error } = await db.from('place_reports').insert({ place_id: id, kind, ...(kind === 'duplicate' ? { same_as: sameAs } : {}) })
  if (error && error.code !== '23505') return { error: errorText(error) }
  return { ok: '알려주셔서 고마워요. 운영팀이 확인할게요.' }
}

/** 장소의 종류를 바꾼다. 등록한 회원과 운영자만 할 수 있다. */
export async function setKind(id: string, kind: string): Promise<State> {
  if (!isId(id) || typeof kind !== 'string') return bad
  const { db } = await requireUser('/map')
  const { error } = await db.rpc('set_place_kind', { place: id, kind })
  return error ? { error: errorText(error) } : { ok: '종류를 바꿨어요.' }
}
