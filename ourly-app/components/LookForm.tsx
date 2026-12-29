'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Profile } from '@/lib/couple'
import { errorText } from '@/lib/errors'
import { shrink } from '@/lib/feed'
import { opens, type Perk } from '@/lib/grade'
import { channel, instagram } from '@/lib/channel'
import { COLOR_NAMES, COLORS, THEMES, type Links, type Look, type Team } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import type { View } from '@/lib/crop'
import { Cropper } from './Cropper'
import { Avatar } from './Avatar'

type Pic = { path: string | null; url: string; blob?: Blob; src?: Blob; view?: View }
const SIZE = { avatar: [640, 640], cover: [1440, 600] } as const
/** 내 프로필과 우리 프로필을 함께 다룬다. team이 있으면 우리 프로필을 고친다. */
export function LookForm({ me, look, urls, team, locks = [] }: { me: Profile; look: Look & Links; urls: Record<string, string>; team?: Pick<Team, 'name' | 'shown'>; locks?: Perk[] }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), made = useRef<string[]>([])
  const first = (p: string | null): Pic => ({ path: p, url: p ? urls[p] ?? '' : '' })
  const [avatar, setAvatar] = useState(first(look.avatar)), [cover, setCover] = useState(first(look.cover)), [bio, setBio] = useState(look.bio), [frame, setFrame] = useState(look.frame), [theme, setTheme] = useState(look.theme), [flag, setFlag] = useState(look.flag)
  const [name, setName] = useState(team?.name ?? ''), [shown, setShown] = useState(team?.shown ?? true), [ig, setIg] = useState(look.ig), [yt, setYt] = useState(look.yt)
  const [busy, setBusy] = useState(''), [say, setSay] = useState(''), [err, setErr] = useState('')
  useEffect(() => () => made.current.forEach(u => URL.revokeObjectURL(u)), [])
  const [crop, setCrop] = useState<{ of: 'avatar' | 'cover'; pic: Pic } | null>(null)
  // 고르면 바로 크기와 위치를 맞추는 창을 연다.
  const choose = (of: 'avatar' | 'cover', max: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setErr(''); setSay('')
    try { const blob = await shrink(f, max), url = URL.createObjectURL(blob); made.current.push(url); setCrop({ of, pic: { path: null, url, src: blob } }) } catch { setErr('이 사진은 열 수 없어요. JPG나 PNG로 바꿔서 올려주세요.') }
  }
  const save = async () => {
    const g = instagram(ig), y = channel(yt)
    if (team && !name.trim()) { setErr('우리 이름을 적어주세요.'); return }
    if (g === null) { setErr('인스타그램 아이디를 확인해주세요.'); return }
    if (y === null) { setErr('유튜브 채널을 확인해주세요. @핸들이나 채널 주소를 적으면 돼요.'); return }
    setErr(''); setSay(''); setBusy('저장 중…')
    const box = db.storage.from('photos'), sent: string[] = []
    const put = async (p: Pic) => {
      if (!p.blob) return p.path
      const path = `${me.id}/${crypto.randomUUID()}.jpg`, { error } = await box.upload(path, p.blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (error) throw new Error('사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.')
      sent.push(path); return path
    }
    try {
      const a = await put(avatar), c = await put(cover), { data, error } = team ? await db.rpc('save_team', { name, bio, avatar: a, cover: c, frame, theme, shown, ig: g, yt: y }) : await db.rpc('save_look', { bio, avatar: a, cover: c, frame, theme, flag, ig: g, yt: y })
      if (error) throw new Error(errorText(error))
      if ((data as string[]).length) await box.remove(data as string[])
      setAvatar({ ...avatar, path: a, blob: undefined }); setCover({ ...cover, path: c, blob: undefined }); setIg(g); setYt(y); setSay(team ? '우리 프로필을 저장했어요.' : '프로필을 저장했어요.'); router.refresh()
    } catch (e) { if (sent.length) await box.remove(sent); setErr((e as Error).message) }
    setBusy('')
  }
  const count = (p: Pic, none: string) => <p className="s" role="status">{p.blob ? <b>사진 1장 선택됨 · 저장하면 바뀌어요</b> : p.url ? '지금 사진 1장' : `선택한 사진 없음 · ${none}`}</p>
  const shut = (key: string) => locks.find(p => p.key === key), why = (key: string) => { const p = shut(key); return p && <p className="s">{opens(p)}이면 바꿀 수 있어요. <Link href="/grade">등급과 체험권 보기</Link></p> }
  const swatch = (now: number, set: (n: number) => void, name: string, none: string, key: string) => <div className="row" role="group" aria-label={name}>{COLORS.map((c, i) => <button key={i} type="button" className="sw" disabled={!!shut(key) && i !== 0 && i !== now} aria-pressed={now === i} aria-label={i ? COLOR_NAMES[i] : none} title={i ? COLOR_NAMES[i] : none} style={{ background: c || 'var(--card)' }} onClick={() => { set(i); setSay('') }}>{!c && '×'}</button>)}</div>
  return (
    <form onSubmit={e => { e.preventDefault(); save() }}>
      {crop && <Cropper src={crop.pic.src ?? crop.pic.url} first={crop.pic.view} width={SIZE[crop.of][0]} height={SIZE[crop.of][1]} round={crop.of === 'avatar'} onClose={() => setCrop(null)}
        onDone={(blob, view) => { const url = URL.createObjectURL(blob), src = crop.pic.src; made.current.push(url); (crop.of === 'avatar' ? setAvatar : setCover)({ path: null, url, blob, src, view: src && view }); setSay(''); setCrop(null) }} />}
      <section className="card look" aria-label="미리보기"><div className="cover" style={{ background: THEMES[theme][1] }}>{cover.url && <img src={cover.url} alt="표지 사진" />}</div>
        <Avatar value={me.character_key} face={{ url: avatar.url, frame }} big /><h2>{team ? name.trim() || '우리 이름' : me.nickname}</h2><p>{bio.trim() || <span className="s">아직 소개가 없어요</span>}</p></section>
      {team && <section className="card"><label>우리 이름<input value={name} maxLength={20} required onChange={e => { setName(e.target.value); setSay('') }} placeholder="예: 몽글이네" /></label>
        <label className="check"><input type="checkbox" checked={shown} onChange={e => { setShown(e.target.checked); setSay('') }} /><span>다른 회원에게 우리 이름으로 보이기</span></label><p className="s">켜면 둘이 쓴 공개 글, 후기, 점령 순위에 우리 이름이 나와요. 끄면 각자 이름으로 보여요. 둘 다 바꿀 수 있어요.</p></section>}
      <section className="card"><h2>사진</h2>
        <div className="row"><label className="btn pickf">{team ? '우리 사진 고르기' : '프로필 사진 고르기'}<input type="file" accept="image/*" onChange={choose('avatar', 2000)} /></label>{avatar.url && <button type="button" onClick={() => setCrop({ of: 'avatar', pic: avatar })}>크기·위치 맞추기</button>}{avatar.url && <button type="button" onClick={() => setAvatar({ path: null, url: '' })}>캐릭터로 돌리기</button>}</div>{count(avatar, '캐릭터로 보여요')}
        <div className="row"><label className="btn pickf">표지 사진 고르기<input type="file" accept="image/*" onChange={choose('cover', 2400)} /></label>{cover.url && <button type="button" onClick={() => setCrop({ of: 'cover', pic: cover })}>크기·위치 맞추기</button>}{cover.url && <button type="button" onClick={() => setCover({ path: null, url: '' })}>표지 빼기</button>}</div>{count(cover, '배경 테마로 보여요')}
        <p className="s">공개로 글, 후기, 댓글을 쓰거나 점령 순위에 이름이 나오면 프로필이 다른 회원에게도 보여요. 상대방 얼굴이 나온 사진은 꼭 허락을 받고 올려주세요.</p></section>
      <section className="card"><label>한 줄 소개<input value={bio} maxLength={50} onChange={e => { setBio(e.target.value); setSay('') }} placeholder="예: 성수 카페 도장 깨는 중" /></label><p className="s">{[...bio].length}/50 · 전화번호나 집 주소는 적지 마세요.</p></section>
      <section className="card"><h2>인스타그램·유튜브</h2><label>인스타그램 (선택)<input value={ig} maxLength={200} autoCapitalize="none" spellCheck={false} onChange={e => { setIg(e.target.value); setSay('') }} placeholder="아이디 또는 프로필 주소" /></label><label>유튜브 (선택)<input value={yt} maxLength={200} autoCapitalize="none" spellCheck={false} onChange={e => { setYt(e.target.value); setSay('') }} placeholder="@핸들 또는 채널 주소" /></label><p className="s">적으면 프로필에 버튼으로 보여요. 비워두면 보이지 않아요.</p></section>
      <section className="card"><h2>꾸미기</h2><b>사진 테두리</b>{swatch(frame, setFrame, '사진 테두리', '테두리 없음', 'frame')}{why('frame')}
        <b>배경 테마</b><div className="themes" role="group" aria-label="배경 테마">{THEMES.map(([n, g], i) => <button key={n} type="button" disabled={!!shut('theme') && i !== 0 && i !== theme} aria-pressed={theme === i} style={{ background: g }} onClick={() => { setTheme(i); setSay('') }}>{n}</button>)}</div>{why('theme')}{cover.url && <p className="s">표지 사진이 있으면 배경 테마 대신 사진이 보여요.</p>}
        {!team && <><b>점령 지도 색</b>{swatch(flag, setFlag, '점령 지도 색', '자동', 'flag')}{why('flag')}<p className="s">연결한 동안에는 대표자가 고른 색이 우리 팀 색이에요.</p></>}</section>
      {err && <p className="err" role="alert">{err}</p>}{say && <p role="status"><b>{say}</b></p>}
      <button className="go" disabled={!!busy}>{busy || '저장하기'}</button>
    </form>
  )
}
