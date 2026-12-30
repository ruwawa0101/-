'use client'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import type { View } from '@/lib/crop'
import { move } from '@/lib/course'
import { addDays, daysBetween, korean } from '@/lib/dates'
import { LATER } from '@/lib/plan'
import { homeOkBy } from '@/lib/home'
import { errorText } from '@/lib/errors'
import { MAX_PHOTOS, shrink, thumb, withThumbs, type Post } from '@/lib/feed'
import type { Place } from '@/lib/place'
import { MAX_VIDEOS, youtubeId, youtubeIds } from '@/lib/youtube'
import { createClient } from '@/lib/supabase/client'
import { Cropper } from './Cropper'
import { YouTubePreview } from './YouTubePreview'
import { Choose } from './Choose'

/** src는 자르기 전 사진. 다시 맞출 때 쓴다. */
type Pic = { url: string; path?: string; blob?: Blob; src?: Blob; view?: View }
type Spot = { id: string; name: string }
type Props = { uid: string; now?: Post; urls: Record<string, string>; ours: Place[]; at: Spot | null; text?: string; first?: { day: string; after: number | null }; ask?: boolean; linked: boolean; today: string; onClose: () => void; onSaved: (text: string) => void }
export function PostForm({ uid, now, urls, ours, at, text = '', first, ask = false, linked, today, onClose, onSaved }: Props) {
  const db = useMemo(() => createClient(), []), file = useRef<HTMLInputElement>(null)
  const [pics, setPics] = useState<Pic[]>(now?.photos.map(path => ({ path, url: urls[path] ?? '' })) ?? []), [body, setBody] = useState(now?.body ?? text), [day, setDay] = useState(now?.day ?? first?.day ?? today)
  // 글을 공개해도 프로필 공개 범위가 더 좁으면 그쪽을 따른다. 둘 중 좁은 쪽을 알려준다.
  const [lock, setLock] = useState('all')
  useEffect(() => { db.rpc('my_open').then(({ data }) => { const o = data as { posts: string; partner: { posts: string } | null } | null; if (o) setLock(['none', 'mutual', 'fans'].find(v => v === o.posts || v === o.partner?.posts) ?? 'all') }) }, [db])
  const [spot, setSpot] = useState<Spot | null>(now ? now.place : at), [q, setQ] = useState(''), [found, setFound] = useState<Place[]>([]), [open, setOpen] = useState<'us' | 'fans' | 'all'>(now ? !now.is_public && !now.open_on ? 'us' : now.fans ? 'fans' : 'all' : typeof first?.after === 'number' ? 'all' : 'us'), [tags, setTags] = useState(now?.tags.map(t => `#${t}`).join(' ') ?? '')
  const [crop, setCrop] = useState<Pic | null>(null), [sort, setSort] = useState(false), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const [tubes, setTubes] = useState(now?.videos.length ? now.videos.map(v => `https://youtu.be/${v}`) : ['']), [addr, setAddr] = useState(now?.address ?? ''), [want, setWant] = useState(''), [hits, setHits] = useState<string[]>([])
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
    const chosen = [...e.target.files ?? []], list = chosen.slice(0, MAX_PHOTOS - pics.length), over = chosen.length - list.length
    e.target.value = ''; if (!list.length) return
    setErr(over ? `사진은 ${MAX_PHOTOS}장까지 올릴 수 있어서 ${over}장은 빼고 담았어요.` : '')
    const out: Pic[] = []
    for (const [i, f] of list.entries()) try { setBusy(`사진 준비 중… ${i + 1}/${list.length}`); const [blob, src] = await Promise.all([shrink(f), shrink(f, 2400)]), url = URL.createObjectURL(blob); made.current.push(url); out.push({ blob, url, src }) } catch { setErr('열 수 없는 사진이 있어요. JPG나 PNG로 바꿔서 올려주세요.') }
    setPics(p => [...p, ...out]); setBusy('')
  }
  const tagList = tags.split(/[\s,#]+/).filter(Boolean)
  const save = async () => {
    const videos = youtubeIds(tubes)
    if (!videos) { setErr('유튜브 영상 링크를 확인해주세요. 영상의 공유 버튼에서 복사한 링크를 붙여넣으면 돼요.'); return }
    if (!pics.length && !videos.length) { setErr('사진이나 유튜브 영상을 하나 이상 넣어주세요.'); return }
    if (open !== 'us' && !await homeOkBy(db, spot?.id)) return
    setErr(''); const box = db.storage.from('photos'), sent: string[] = [], photos: string[] = []
    try {
      for (const [i, p] of pics.entries()) {
        if (p.path) { photos.push(p.path); continue }
        setBusy(`사진 올리는 중… ${i + 1}/${pics.length}`)
        const path = `${uid}/${crypto.randomUUID()}.jpg`, { error } = await box.upload(path, p.blob!, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (error) throw new Error('사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.')
        sent.push(path); photos.push(path)
        // 작은 사진은 없어도 큰 사진이 대신 나오므로 실패해도 그대로 올린다.
        try { const t = await box.upload(thumb(path), await shrink(p.blob!, 480), { contentType: 'image/jpeg', cacheControl: '31536000' }); if (!t.error) sent.push(thumb(path)) } catch { /* 위와 같다 */ }
      }
      setBusy('저장 중…')
      const { data, error } = await db.rpc('save_post', { body, photos, day, open: open !== 'us', fans: open === 'fans', tags: tagList, sponsored: ad, ...(later ? { open_on: opens } : {}), place: spot?.id ?? null, post: now?.id ?? null, videos, address: spot ? '' : addr })
      if (error) throw new Error(errorText(error))
      const gone = now?.photos.filter(p => !photos.includes(p)) ?? []
      if (gone.length) await box.remove(withThumbs(gone))
      onSaved(data === 'later' ? `올렸어요. ${korean(opens)}에 저절로 공개돼요. 그 전에는 ${linked ? '우리만' : '나만'} 볼 수 있어요.` : data === 'waiting' ? open === 'fans' ? '올렸어요. 대표자가 승인하면 팔로워에게 보여요.' : '올렸어요. 대표자가 승인하면 모두에게 보여요.' : now ? '글을 고쳤어요.' : spot ? `피드에 올렸어요. ${spot.name}도 지도에 저장했어요.` : '피드에 올렸어요.')
    } catch (e) { if (sent.length) await box.remove(sent); setErr((e as Error).message); setBusy('') }
  }
  // 데이트한 날부터 며칠 뒤에 공개할지. 이미 공개한 글에는 묻지 않는다.
  const gap = now?.open_on ? daysBetween(now.day, now.open_on) : first?.after ?? 0, [wait, setWait] = useState<number>(LATER.some(([n]) => n === gap) ? gap : 7), day2 = day || today, opens = addDays(day2, wait), later = !now?.is_public && open !== 'us' && wait > 0 && opens > today
  const [ad, setAd] = useState(now?.ad ?? false)
  const shift = (i: number, by: number) => setPics(move(pics, i, i + by))
  const mine = ours.filter(p => p.visited_on).slice(0, 8)
  return (
    <form className="card" onSubmit={e => { e.preventDefault(); save() }}>
      <h2>{now ? '글 고치기' : '사진·영상 올리기'}</h2>
      <p className="row sp" role="status"><b>{pics.length ? `사진 ${pics.length}장 선택됨` : '선택한 사진 없음'}</b><span className="s">최대 {MAX_PHOTOS}장</span></p>
      <div className="pics">{pics.map((p, i) => <div key={p.url + i}><button type="button" className="fit" aria-label={`사진 ${i + 1} 크기와 위치 맞추기`} disabled={!!busy || sort} onClick={() => setCrop(p)}><img src={p.url} alt={`고른 사진 ${i + 1}`} /><em aria-hidden="true">{i + 1}</em>{!sort && <span>맞추기</span>}</button>{sort && pics.length > 1 ? <span className="mvs"><button type="button" aria-label={`사진 ${i + 1} 앞으로`} disabled={!i} onClick={() => shift(i, -1)}>‹</button><button type="button" aria-label={`사진 ${i + 1} 뒤로`} disabled={i === pics.length - 1} onClick={() => shift(i, 1)}>›</button></span> : <button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => setPics(pics.filter((_, j) => j !== i))}>×</button>}</div>)}
        {pics.length < MAX_PHOTOS && <button type="button" className="plus" disabled={!!busy} onClick={() => file.current?.click()}>+<span>{pics.length}/{MAX_PHOTOS}</span></button>}</div>
      {pics.length > 1 && <button type="button" aria-pressed={sort} disabled={!!busy} onClick={() => setSort(!sort)}>{sort ? '순서 다 바꿨어요' : '사진 순서 바꾸기'}</button>}
      {pics.length > 0 && <p className="s">{sort && pics.length > 1 ? '화살표로 옮겨요. 1번 사진이 피드에 대표로 보여요.' : '사진을 누르면 크기와 위치를 맞출 수 있어요. 첫 사진이 피드에 대표로 보여요.'}</p>}
      {crop && <Cropper src={crop.src ?? crop.url} first={crop.view} width={1440} height={1440} onClose={() => setCrop(null)} onDone={(blob, view) => { const url = URL.createObjectURL(blob); made.current.push(url); setPics(l => l.map(p => p === crop ? { blob, url, src: crop.src, view: crop.src && view } : p)); setCrop(null) }} />}
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={add} />
      <label>내용<textarea rows={4} maxLength={1000} value={body} onChange={e => setBody(e.target.value)} placeholder="오늘 데이트는 어땠나요?" /></label>
      <label>태그 (선택)<input value={tags} maxLength={90} autoComplete="off" onChange={e => { setTags(e.target.value); setErr('') }} placeholder="#비오는날 #성수" /></label>{tagList.length > 0 && <p className="s">{tagList.map(t => `#${t}`).join(' ')} · {tagList.length}/5</p>}
      {tubes.map((t, i) => { const id = youtubeId(t); return <div key={i} className="stack" style={{ gap: 8 }}>
        <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'end' }}><label style={{ flex: 1, minWidth: 0 }}>유튜브 링크 {tubes.length > 1 ? i + 1 : '(선택)'}<input value={t} onChange={e => { setTubes(tubes.map((x, j) => j === i ? e.target.value : x)); setErr('') }} inputMode="url" maxLength={300} autoCapitalize="none" spellCheck={false} placeholder="https://youtu.be/..." /></label>
          {tubes.length > 1 && <button type="button" aria-label={`유튜브 링크 ${i + 1} 빼기`} onClick={() => setTubes(tubes.filter((_, j) => j !== i))}>빼기</button>}</div>
        {id && <YouTubePreview key={id} url={t} />}</div> })}
      {tubes.length < MAX_VIDEOS && tubes.at(-1)!.trim() && <button type="button" onClick={() => setTubes([...tubes, ''])}>+ 링크 추가 ({tubes.length}/{MAX_VIDEOS})</button>}
      <p className="s">사진과 함께 올리면 사진 아래에 영상이 나와요.</p>
      <label>데이트한 날<input type="date" value={day} max={today} min="2000-01-01" required onChange={e => setDay(e.target.value)} /></label>
      {spot ? <div className="row sp" style={{ flexWrap: 'nowrap' }}><p><span className="s">장소</span><br /><b>{spot.name}</b><br /><span className="s">올리면 {linked ? '우리' : '내'} 지도에 저장되고 활동 수와 점령 점수에 들어가요. 저장은 지도에서 취소할 수 있어요. {linked ? '우리만' : '나만'} 보는 글도 점수에 들어가지만, 글과 장소 이름은 남에게 보이지 않아요.</span></p><button type="button" style={{ flex: 'none' }} onClick={() => setSpot(null)}>빼기</button></div>
        : <div className="stack" style={{ gap: 8 }}><label>장소 (선택)<input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="장소 이름으로 찾기" /></label>
          <div className="row">{(q.trim() ? found : mine).map(p => <button key={p.id} type="button" onClick={() => { setSpot(p); setQ('') }}>{p.name}</button>)}</div>
          <label>주소 (선택)<input value={addr} maxLength={120} onChange={e => { setAddr(e.target.value); setWant(e.target.value) }} placeholder="예: 성동구 연무장길 12" /></label>
          {hits.length > 0 && <div className="stack note" style={{ gap: 8 }}><b>이 주소인가요?</b>{hits.map(h => <button key={h} type="button" onClick={() => { setAddr(h); setWant('') }}>{h}</button>)}</div>}
          <p className="s">장소나 주소를 넣고 공개하면, 지도에서 그 장소나 주소를 찾는 사람에게 후기처럼 보여요. 집 주소는 적지 마세요.</p></div>}
      <fieldset className="who2 w3"><legend>누가 볼 수 있나요?</legend>{([['us', linked ? '우리만' : '나만'], ['fans', '팔로워만'], ['all', '모두에게']] as const).map(([k, n]) => <label key={k}><input type="radio" name="open" checked={open === k} onChange={() => setOpen(k)} />{n}</label>)}</fieldset>
      {open !== 'us' && <p className="s">{lock === 'none' ? '지금은 프로필 공개 범위가 ‘우리만 보기’라 다른 회원에게 보이지 않아요.' : lock === 'mutual' ? '비공개 계정이라 서로 팔로우한 회원만 볼 수 있어요.' : open === 'fans' || lock === 'fans' ? '팔로우한 회원만 볼 수 있어요. 누구나 팔로우할 수 있으니 완전히 숨겨지는 것은 아니에요.' : '로그인한 회원 모두가 볼 수 있어요. 데이트한 날은 달까지만 보여요.'} 집이나 회사, 연락처가 보이지 않는지 확인하고, 다른 사람 얼굴은 허락을 받고 올려주세요.</p>}
      {open !== 'us' && !now?.is_public && <div className="stack" style={{ gap: 8 }}><Choose show wide label="언제 공개할까요?" value={wait} list={LATER as readonly (readonly [number, string])[]} onPick={setWait} />
        <p className="s">{!wait ? '올리면 바로 보여요. 지금 있는 곳이 알려질까 걱정되면 며칠 뒤로 미뤄보세요.' : later ? `데이트한 날부터 세요. ${korean(opens)} 오전 10시에 저절로 공개되고, 그 전에는 ${linked ? '우리만' : '나만'} 볼 수 있어요.${ask ? ' 그날 대표자에게 공개해도 되는지 물어봐요.' : ''}` : '데이트한 날부터 벌써 그만큼 지나서, 올리면 바로 공개돼요.'}</p></div>}
      <label className="check"><input type="checkbox" checked={ad} onChange={e => setAd(e.target.checked)} />대가를 받은 글이에요</label>{ad && <p className="s">글에 &lsquo;광고&rsquo; 표시가 붙어요. 돈, 제품, 초대권을 받았거나 할인을 받고 쓴 글이면 꼭 켜주세요.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={!!busy}>{busy || (now ? '저장' : '올리기')}</button><button type="button" disabled={!!busy} onClick={onClose}>취소</button></div>
    </form>
  )
}
