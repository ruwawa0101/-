'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Profile } from '@/lib/couple'
import { errorText } from '@/lib/errors'
import { shrink } from '@/lib/feed'
import { COLOR_NAMES, COLORS, THEMES, type Look } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'

type Pic = { path: string | null; url: string; blob?: Blob }
export function LookForm({ me, look, urls }: { me: Profile; look: Look; urls: Record<string, string> }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), made = useRef<string[]>([])
  const first = (p: string | null): Pic => ({ path: p, url: p ? urls[p] ?? '' : '' })
  const [avatar, setAvatar] = useState(first(look.avatar)), [cover, setCover] = useState(first(look.cover)), [bio, setBio] = useState(look.bio), [frame, setFrame] = useState(look.frame), [theme, setTheme] = useState(look.theme), [flag, setFlag] = useState(look.flag)
  const [busy, setBusy] = useState(''), [say, setSay] = useState(''), [err, setErr] = useState('')
  useEffect(() => () => made.current.forEach(u => URL.revokeObjectURL(u)), [])
  const choose = (set: (p: Pic) => void, max: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setErr(''); setSay('')
    try { const blob = await shrink(f, max), url = URL.createObjectURL(blob); made.current.push(url); set({ path: null, url, blob }) } catch { setErr('이 사진은 열 수 없어요. JPG나 PNG로 바꿔서 올려주세요.') }
  }
  const save = async () => {
    setErr(''); setSay(''); setBusy('저장 중…')
    const box = db.storage.from('photos'), sent: string[] = []
    const put = async (p: Pic) => {
      if (!p.blob) return p.path
      const path = `${me.id}/${crypto.randomUUID()}.jpg`, { error } = await box.upload(path, p.blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (error) throw new Error('사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.')
      sent.push(path); return path
    }
    try {
      const a = await put(avatar), c = await put(cover), { data, error } = await db.rpc('save_look', { bio, avatar: a, cover: c, frame, theme, flag })
      if (error) throw new Error(errorText(error))
      if ((data as string[]).length) await box.remove(data as string[])
      setAvatar({ path: a, url: avatar.url }); setCover({ path: c, url: cover.url }); setSay('프로필을 저장했어요.'); router.refresh()
    } catch (e) { if (sent.length) await box.remove(sent); setErr((e as Error).message) }
    setBusy('')
  }
  const swatch = (now: number, set: (n: number) => void, name: string, none: string) => <div className="row" role="group" aria-label={name}>{COLORS.map((c, i) => <button key={i} type="button" className="sw" aria-pressed={now === i} aria-label={i ? COLOR_NAMES[i] : none} title={i ? COLOR_NAMES[i] : none} style={{ background: c || 'var(--card)' }} onClick={() => { set(i); setSay('') }}>{!c && '×'}</button>)}</div>
  return (
    <form onSubmit={e => { e.preventDefault(); save() }}>
      <section className="card look" aria-label="미리보기"><div className="cover" style={{ background: THEMES[theme][1] }}>{cover.url && <img src={cover.url} alt="표지 사진" />}</div>
        <Avatar value={me.character_key} face={{ url: avatar.url, frame }} big /><h2>{me.nickname}</h2><p>{bio.trim() || <span className="s">아직 소개가 없어요</span>}</p></section>
      <section className="card"><h2>사진</h2>
        <div className="row"><label className="btn pickf">프로필 사진 고르기<input type="file" accept="image/*" onChange={choose(setAvatar, 640)} /></label>{avatar.url && <button type="button" onClick={() => setAvatar({ path: null, url: '' })}>캐릭터로 돌리기</button>}</div>
        <div className="row"><label className="btn pickf">표지 사진 고르기<input type="file" accept="image/*" onChange={choose(setCover, 1440)} /></label>{cover.url && <button type="button" onClick={() => setCover({ path: null, url: '' })}>표지 빼기</button>}</div>
        <p className="s">공개로 글, 후기, 댓글을 쓰면 프로필이 다른 회원에게도 보여요. 상대방 얼굴이 나온 사진은 꼭 허락을 받고 올려주세요.</p></section>
      <section className="card"><label>한 줄 소개<input value={bio} maxLength={50} onChange={e => { setBio(e.target.value); setSay('') }} placeholder="예: 성수 카페 도장 깨는 중" /></label><p className="s">{[...bio].length}/50 · 전화번호나 집 주소는 적지 마세요.</p></section>
      <section className="card"><h2>꾸미기</h2><b>사진 테두리</b>{swatch(frame, setFrame, '사진 테두리', '테두리 없음')}
        <b>배경 테마</b><div className="themes" role="group" aria-label="배경 테마">{THEMES.map(([n, g], i) => <button key={n} type="button" aria-pressed={theme === i} style={{ background: g }} onClick={() => { setTheme(i); setSay('') }}>{n}</button>)}</div>{cover.url && <p className="s">표지 사진이 있으면 배경 테마 대신 사진이 보여요.</p>}
        <b>점령 지도 색</b>{swatch(flag, setFlag, '점령 지도 색', '자동')}<p className="s">연결한 동안에는 대표자가 고른 색이 우리 팀 색이에요.</p></section>
      {err && <p className="err" role="alert">{err}</p>}{say && <p role="status"><b>{say}</b></p>}
      <button className="go" disabled={!!busy}>{busy || '저장하기'}</button>
    </form>
  )
}
