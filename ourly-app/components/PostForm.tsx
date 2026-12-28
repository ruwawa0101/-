'use client'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { errorText } from '@/lib/errors'
import { MAX_PHOTOS, shrink, type Post } from '@/lib/feed'
import type { Place } from '@/lib/place'
import { youtubeId } from '@/lib/youtube'
import { createClient } from '@/lib/supabase/client'
import { YouTubePreview } from './YouTubePreview'

type Pic = { url: string; path?: string; blob?: Blob }
type Spot = { id: string; name: string }
type Props = { uid: string; now?: Post; urls: Record<string, string>; ours: Place[]; at: Spot | null; linked: boolean; today: string; onClose: () => void; onSaved: (text: string) => void }
export function PostForm({ uid, now, urls, ours, at, linked, today, onClose, onSaved }: Props) {
  const db = useMemo(() => createClient(), []), file = useRef<HTMLInputElement>(null)
  const [pics, setPics] = useState<Pic[]>(now?.photos.map(path => ({ path, url: urls[path] ?? '' })) ?? []), [body, setBody] = useState(now?.body ?? ''), [day, setDay] = useState(now?.day ?? today)
  const [spot, setSpot] = useState<Spot | null>(now ? now.place : at), [q, setQ] = useState(''), [found, setFound] = useState<Place[]>([]), [open, setOpen] = useState(now?.is_public ?? false)
  const [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const [tube, setTube] = useState(now?.video ? `https://youtu.be/${now.video}` : ''), [addr, setAddr] = useState(now?.address ?? ''), [want, setWant] = useState(''), [hits, setHits] = useState<string[]>([])
  // 주소를 적으면 가게 주소에서 찾아 정확한 표기를 골라 쓸 수 있게 한다.
  useEffect(() => {
    if (want.trim().length < 3) { setHits([]); return }
    let gone = false
    const t = setTimeout(async () => { const { data } = await db.rpc('find_address', { q: want.trim() }); if (!gone) setHits(((data ?? []) as { address: string }[]).map(x => x.address)) }, 400)
    return () => { gone = true; clearTimeout(t) }
  }, [want, db])
  const made = useRef<string[]>([])
  useEffect(() => () => made.current.forEach(u => URL.revokeObjectURL(u)), [])
  useEffect(() => {
    if (!q.trim()) { setFound([]); return }
    let gone = false
    const t = setTimeout(async () => { const { data } = await db.rpc('search_places', { q: q.trim() }); if (!gone) setFound(((data ?? []) as Place[]).slice(0, 6)) }, 300)
    return () => { gone = true; clearTimeout(t) }
  }, [q, db])
  const add = async (e: ChangeEvent<HTMLInputElement>) => {
    const list = [...e.target.files ?? []].slice(0, MAX_PHOTOS - pics.length)
    e.target.value = ''; setErr(''); setBusy('사진 준비 중…')
    const out: Pic[] = []
    for (const f of list) try { const blob = await shrink(f), url = URL.createObjectURL(blob); made.current.push(url); out.push({ blob, url }) } catch { setErr('열 수 없는 사진이 있어요. JPG나 PNG로 바꿔서 올려주세요.') }
    setPics(p => [...p, ...out]); setBusy('')
  }
  const save = async () => {
    const video = tube.trim() ? youtubeId(tube) : ''
    if (video === null) { setErr('유튜브 영상 링크를 확인해주세요. 영상의 공유 버튼에서 복사한 링크를 붙여넣으면 돼요.'); return }
    if (!pics.length && !video) { setErr('사진이나 유튜브 영상을 하나 이상 넣어주세요.'); return }
    setErr(''); const box = db.storage.from('photos'), sent: string[] = [], photos: string[] = []
    try {
      for (const [i, p] of pics.entries()) {
        if (p.path) { photos.push(p.path); continue }
        setBusy(`사진 올리는 중… ${i + 1}/${pics.length}`)
        const path = `${uid}/${crypto.randomUUID()}.jpg`, { error } = await box.upload(path, p.blob!, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (error) throw new Error('사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.')
        sent.push(path); photos.push(path)
      }
      setBusy('저장 중…')
      const { data, error } = await db.rpc('save_post', { body, photos, day, open, place: spot?.id ?? null, post: now?.id ?? null, video, address: spot ? '' : addr })
      if (error) throw new Error(errorText(error))
      const gone = now?.photos.filter(p => !photos.includes(p)) ?? []
      if (gone.length) await box.remove(gone)
      onSaved(data === 'waiting' ? '올렸어요. 대표자가 승인하면 모두에게 보여요.' : now ? '글을 고쳤어요.' : '피드에 올렸어요.')
    } catch (e) { if (sent.length) await box.remove(sent); setErr((e as Error).message); setBusy('') }
  }
  const mine = ours.filter(p => p.visited_on).slice(0, 8)
  return (
    <form className="card" onSubmit={e => { e.preventDefault(); save() }}>
      <h2>{now ? '글 고치기' : '사진·영상 올리기'}</h2>
      <div className="pics">{pics.map((p, i) => <div key={p.url + i}><img src={p.url} alt={`고른 사진 ${i + 1}`} /><button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => setPics(pics.filter((_, j) => j !== i))}>×</button></div>)}
        {pics.length < MAX_PHOTOS && <button type="button" className="plus" disabled={!!busy} onClick={() => file.current?.click()}>+<span>{pics.length}/{MAX_PHOTOS}</span></button>}</div>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={add} />
      <label>내용<textarea rows={4} maxLength={1000} value={body} onChange={e => setBody(e.target.value)} placeholder="오늘 데이트는 어땠나요?" /></label>
      <label>유튜브 링크 (선택)<input value={tube} onChange={e => { setTube(e.target.value); setErr('') }} inputMode="url" maxLength={300} autoCapitalize="none" spellCheck={false} placeholder="https://youtu.be/..." /></label>
      {youtubeId(tube) && <YouTubePreview key={youtubeId(tube)} url={tube} />}
      <label>데이트한 날<input type="date" value={day} max={today} min="2000-01-01" required onChange={e => setDay(e.target.value)} /></label>
      {spot ? <div className="row sp"><p><span className="s">장소</span><br /><b>{spot.name}</b></p><button type="button" onClick={() => setSpot(null)}>빼기</button></div>
        : <div className="stack" style={{ gap: 8 }}><label>장소 (선택)<input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="장소 이름으로 찾기" /></label>
          <div className="row">{(q.trim() ? found : mine).map(p => <button key={p.id} type="button" onClick={() => { setSpot(p); setQ('') }}>{p.name}</button>)}</div>
          <label>주소 (선택)<input value={addr} maxLength={120} onChange={e => { setAddr(e.target.value); setWant(e.target.value) }} placeholder="예: 성동구 연무장길 12" /></label>
          {hits.length > 0 && <div className="stack note" style={{ gap: 8 }}><b>이 주소인가요?</b>{hits.map(h => <button key={h} type="button" onClick={() => { setAddr(h); setWant('') }}>{h}</button>)}</div>}
          <p className="s">장소나 주소를 넣고 공개하면, 지도에서 그 장소나 주소를 찾는 사람에게 후기처럼 보여요. 집 주소는 적지 마세요.</p></div>}
      <fieldset className="who2"><legend>누가 볼 수 있나요?</legend><label><input type="radio" name="open" checked={!open} onChange={() => setOpen(false)} />{linked ? '우리만' : '나만'}</label><label><input type="radio" name="open" checked={open} onChange={() => setOpen(true)} />모두에게</label></fieldset>
      {open && <p className="s">로그인한 회원 모두가 볼 수 있어요. 집이나 회사, 연락처가 보이지 않는지 확인하고, 다른 사람 얼굴은 허락을 받고 올려주세요.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={!!busy}>{busy || (now ? '저장' : '올리기')}</button><button type="button" disabled={!!busy} onClick={onClose}>취소</button></div>
    </form>
  )
}
