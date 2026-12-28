'use server'
import { revalidatePath } from 'next/cache'
import type { State } from '../actions'
import { MAX_STOPS } from '@/lib/course'
import { today } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { requireUser } from '@/lib/supabase/server'

const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)
const bad: State = { error: '찾을 수 없어요. 새로고침해주세요.' }
const done = () => { revalidatePath('/courses'); revalidatePath('/') }

export type Draft = { id?: string; seen?: number; title: string; date: string; places: string[] }
export async function saveCourse(d: Draft): Promise<State & { id?: string }> {
  const title = String(d.title ?? '').trim(), date = String(d.date ?? '')
  if (!title || [...title].length > 40) return { error: '코스 이름은 1~40자로 적어주세요.' }
  if (date && (!isDate(date) || date < '2000-01-01' || date > '2100-01-01')) return { error: '날짜를 확인해주세요.' }
  if (!Array.isArray(d.places) || !d.places.length || d.places.length > MAX_STOPS) return { error: `장소를 1곳에서 ${MAX_STOPS}곳까지 담아주세요.` }
  if (!d.places.every(isId) || (d.id && (!isId(d.id) || !Number.isInteger(d.seen)))) return bad
  const { db } = await requireUser('/courses')
  const { data, error } = await db.rpc('save_course', { title, places: d.places, on_date: date || null, course: d.id ?? null, seen: d.seen ?? null })
  if (error) return { error: errorText(error) }
  done()
  return { ok: d.id ? '코스를 고쳤어요.' : '코스를 만들었어요.', id: data as string }
}

/** 다녀온 날을 적는다. 날짜가 비어 있으면 다녀오기 전으로 되돌린다. */
export async function finishCourse(id: string, date: string): Promise<State> {
  if (!isId(id) || (date && !isDate(date))) return bad
  if (date > today()) return { error: '오늘이나 이전 날짜를 골라주세요.' }
  const { db } = await requireUser('/courses')
  const { error } = await db.rpc('finish_course', { course: id, day: date || null })
  if (error) return { error: errorText(error) }
  done()
  return { ok: date ? '다녀온 코스로 옮기고 장소마다 방문일을 적었어요.' : '다시 갈 코스로 옮겼어요. 적어둔 방문일은 그대로예요.' }
}

export async function deleteCourse(id: string): Promise<State> {
  if (!isId(id)) return bad
  const { db } = await requireUser('/courses')
  const { error } = await db.from('courses').delete().eq('id', id)
  if (error) return { error: errorText(error) }
  done()
  return { ok: '코스를 지웠어요.' }
}
