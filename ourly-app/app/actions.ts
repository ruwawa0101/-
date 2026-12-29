'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { isCharacterKey } from '@/lib/characters'
import { today } from '@/lib/dates'
import { SITE_URL } from '@/lib/env'
import { errorText } from '@/lib/errors'
import { safeNext } from '@/lib/safe-next'
import { requireUser } from '@/lib/supabase/server'

export type State = { error?: string; ok?: string; url?: string }
const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)

export async function saveProfile(_: State, f: FormData): Promise<State> {
  const { db, uid } = await requireUser()
  const nickname = text(f, 'nickname'), birthday = text(f, 'birthday'), character_key = text(f, 'character')
  if (!nickname || [...nickname].length > 10) return { error: '이름은 1~10자로 적어주세요.' }
  if (birthday && (!isDate(birthday) || birthday > today() || birthday < '1900-01-01')) return { error: '생일을 확인해주세요.' }
  if (!isCharacterKey(character_key)) return { error: '캐릭터를 골라주세요.' }
  const row = { nickname, birthday: birthday || null, character_key }
  const next = safeNext(text(f, 'next')), { data, error } = await db.from('profiles').update(row).eq('id', uid).select('id')
  if (error) return { error: errorText(error) }
  if (!data.length) {
    const { error: e } = await db.from('profiles').insert({ id: uid, ...row })
    if (e) return { error: errorText(e) }
  }
  revalidatePath('/', 'layout')
  redirect(data.length ? next : `/hello?next=${encodeURIComponent(next)}`)
}

export async function createInvite(): Promise<State> {
  const { db } = await requireUser()
  const made = await db.rpc('create_couple')
  if (made.error) return { error: errorText(made.error) }
  const { data, error } = await db.rpc('create_invite')
  if (error) return { error: errorText(error) }
  revalidatePath('/', 'layout')
  return { url: `${SITE_URL}/invite/${data}` }
}

export async function acceptInvite(_: State, f: FormData): Promise<State> {
  const token = text(f, 'token')
  if (!/^[0-9a-f]{64}$/.test(token)) return { error: '초대 링크를 확인해주세요.' }
  const { db } = await requireUser(`/invite/${token}`)
  const { error } = await db.rpc('accept_invite', { token })
  if (error) return { error: errorText(error) }
  revalidatePath('/', 'layout')
  redirect('/?welcome=1')
}

export async function saveSince(_: State, f: FormData): Promise<State> {
  const since = text(f, 'since')
  if (since && (!isDate(since) || since > today())) return { error: '오늘이나 이전 날짜를 골라주세요.' }
  const { db } = await requireUser()
  const { data: id, error } = await db.rpc('create_couple')
  if (error) return { error: errorText(error) }
  const { error: e } = await db.from('couples').update({ since: since || null }).eq('id', id)
  if (e) return { error: errorText(e) }
  revalidatePath('/', 'layout')
  return { ok: '저장했어요.' }
}

export async function saveWed(_: State, f: FormData): Promise<State> {
  const wed = text(f, 'wed'), last = `${+today().slice(0, 4) + 5}-12-31`
  if (wed && (!isDate(wed) || wed < '1950-01-01' || wed > last)) return { error: '날짜를 확인해주세요. 결혼식은 5년 뒤까지 적을 수 있어요.' }
  const { db } = await requireUser()
  const { data: id, error } = await db.rpc('create_couple')
  if (error) return { error: errorText(error) }
  const { error: e } = await db.from('couples').update({ wed: wed || null }).eq('id', id)
  if (e) return { error: errorText(e) }
  revalidatePath('/', 'layout')
  return { ok: wed ? '저장했어요.' : '결혼한 날을 지웠어요.' }
}

export async function saveMainDay(_: State, f: FormData): Promise<State> {
  const main_day = text(f, 'main') === 'wed' ? 'wed' : 'since', { db } = await requireUser(), { data: id, error } = await db.rpc('create_couple')
  if (error) return { error: errorText(error) }
  const { error: e } = await db.from('couples').update({ main_day }).eq('id', id)
  if (e) return { error: errorText(e) }
  revalidatePath('/', 'layout')
  return { ok: '홈에 보여줄 날을 바꿨어요.' }
}

export async function addAnniversary(_: State, f: FormData): Promise<State> {
  const title = text(f, 'title'), on_date = text(f, 'date')
  if (!title || [...title].length > 30) return { error: '이름은 1~30자로 적어주세요.' }
  if (!isDate(on_date)) return { error: '날짜를 골라주세요.' }
  const { db } = await requireUser()
  const { data: couple_id, error } = await db.rpc('create_couple')
  if (error) return { error: errorText(error) }
  const { error: e } = await db.from('anniversaries').insert({ couple_id, title, on_date, yearly: f.get('yearly') === 'on' })
  if (e) return { error: errorText(e) }
  revalidatePath('/', 'layout')
  return { ok: '기념일을 추가했어요.' }
}

export async function deleteAnniversary(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser()
  const { error } = await db.from('anniversaries').delete().eq('id', text(f, 'id'))
  if (error) return { error: errorText(error) }
  revalidatePath('/', 'layout')
  return {}
}

export async function requestRepChange(): Promise<State> {
  const { db } = await requireUser('/settings')
  const { error } = await db.rpc('request_rep_change')
  revalidatePath('/', 'layout')
  return error ? { error: errorText(error) } : { ok: '상대방이 동의하면 바뀌어요.' }
}

export async function answerRepChange(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser('/settings')
  const { error } = await db.rpc('answer_rep_change', { agree: f.get('agree') === 'yes' })
  revalidatePath('/', 'layout')
  return error ? { error: errorText(error) } : {}
}

export async function disconnect(): Promise<State> {
  const { db } = await requireUser('/settings')
  const { error } = await db.rpc('disconnect_couple')
  if (error) return { error: errorText(error) }
  revalidatePath('/', 'layout')
  redirect('/?ended=1')
}

export async function signOut() {
  const { db } = await requireUser()
  await db.auth.signOut({ scope: 'local' })
  revalidatePath('/', 'layout')
  redirect('/login')
}

export async function deleteAccount(): Promise<State> {
  const { db, uid } = await requireUser('/settings')
  // 올린 사진 파일부터 지운다. 계정이 없어진 뒤에는 지울 수 없다.
  const box = db.storage.from('photos')
  for (;;) {
    const { data, error } = await box.list(uid, { limit: 100 })
    if (error) return { error: '사진을 지우지 못했어요. 조금 뒤에 다시 해주세요.' }
    if (!data.length) break
    const gone = await box.remove(data.map(f => `${uid}/${f.name}`))
    if (gone.error || !gone.data.length) return { error: '사진을 지우지 못했어요. 조금 뒤에 다시 해주세요.' }
  }
  const { error } = await db.rpc('delete_my_account')
  if (error) return { error: errorText(error) }
  await db.auth.signOut({ scope: 'local' })
  revalidatePath('/', 'layout')
  redirect('/login?bye=1')
}
