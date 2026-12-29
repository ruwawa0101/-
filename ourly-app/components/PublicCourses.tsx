'use client'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { VIBES, won } from '@/lib/about'
import { distance, length, type PublicCourse } from '@/lib/course'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { signPhotos } from '@/lib/feed'
import { SIDO, sidoOf } from '@/lib/recent'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'
import { Badge } from './Badge'
import { CharacterImage } from './CharacterImage'
import { legText } from '@/lib/travel'
import { CourseMap } from './CourseMap'
import { Flag } from './Flag'
import { useKinds } from './Kinds'

type Review = { id: string; author: string; mine: boolean; ours: boolean; nickname: string; character_key: string; stars: number; body: string; hidden: boolean; created_at: string }
const HEART = 'M12 20.500C5.500 15.500 3 12.300 3 8.700 3 6 5 4 7.500 4 9.400 4 11 5 12 6.800 13 5 14.600 4 16.500 4 19 4 21 6 21 8.700c0 3.600-2.500 6.800-9 11.800Z'
/** 모두가 보는 코스: 인기 순위, 자세히 보기, 후기. */
export function PublicCourses({ open, onCopied }: { open: string; onCopied: (id: string) => void }) {
  const db = useMemo(() => createClient(), []), { of } = useKinds(), [sort, setSort] = useState<'hot' | 'new' | 'cheap'>('hot'), [region, setRegion] = useState(''), [vibe, setVibe] = useState(''), [list, setList] = useState<PublicCourse[] | null>(null), [sel, setSel] = useState<PublicCourse | null>(null), [urls, setUrls] = useState<Record<string, string>>({})
  const [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const load = useCallback(async (args: object) => {
    const { data, error } = await db.rpc('public_courses', args)
    if (error) { setErr(errorText(error)); return [] }
    const l = data as PublicCourse[], got = await signPhotos(db, l.flatMap(c => (c.team ?? c.face).avatar ?? [])); setUrls(u => ({ ...u, ...got })); setErr(''); return l
  }, [db])
  useEffect(() => { let gone = false; setList(null); load({ sort, region, vibe }).then(l => { if (!gone) setList(l) }); return () => { gone = true } }, [load, sort, region, vibe])
  useEffect(() => { if (open) load({ course: open }).then(l => l[0] ? setSel(l[0]) : setSay('지금은 볼 수 없는 코스예요.')) }, [load, open])
  const change = (c: PublicCourse) => { setSel(s => s?.id === c.id ? c : s); setList(l => l?.map(x => x.id === c.id ? c : x) ?? null) }
  const like = async (c: PublicCourse) => { const { data, error } = await db.rpc('like_course', { course: c.id, on_: !c.liked }); if (error) setErr(errorText(error)); else change({ ...c, liked: !c.liked, likes: data as number }) }
  const copy = (c: PublicCourse) => start(async () => { const { data, error } = await db.rpc('copy_course', { course: c.id }); if (error) setErr(errorText(error)); else onCopied(data as string) })
  const name = (c: PublicCourse) => c.team?.name ?? c.nickname
  const heart = (c: PublicCourse) => <button type="button" className="like" aria-pressed={c.liked} aria-label={`${c.title} 좋아요 ${c.likes}개`} onClick={() => like(c)}><svg viewBox="0 0 24 24" width="22" height="22" fill={c.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={HEART} /></svg>{c.likes}</button>
  if (sel) return (
    <>
      <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => { setSel(null); setSay('') }}>‹ 목록으로</button>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row" style={{ flexWrap: 'nowrap' }}><Link href={`/member?id=${sel.who}`} aria-label={`${name(sel)} 프로필`}><Avatar value={sel.character_key} face={{ url: urls[(sel.team ?? sel.face).avatar ?? ''] ?? '', frame: (sel.team ?? sel.face).frame }} /></Link><div><h2>{sel.title}</h2><p className="s">{name(sel)} <Badge n={sel.tier} size={16} /> · {sel.stops.length}곳{sel.stops.length > 1 && ` · 직선거리 ${distance(length(sel.stops))}`}</p></div></div>
      {(sel.cost !== null || sel.vibes.length > 0) && <p className="row">{[won(sel.cost), ...sel.vibes].filter(Boolean).map(t => <span key={t} className="tag">{t}</span>)}</p>}
      {sel.memo && <p style={{ whiteSpace: 'pre-wrap' }}>{sel.memo}</p>}
      {sel.stops.length > 0 && <CourseMap stops={sel.stops} />}
      <section className="card"><h2>방문 순서</h2><ol className="stops">{sel.stops.map((s, i) => <li key={s.id}><span className="cl">{i + 1}</span><span className="x"><b>{s.name}</b><br /><span className="s">{[of(s.category).label, i > 0 && `앞 장소에서 ${legText(sel.stops[i - 1], s)}`].filter(Boolean).join(' · ')}</span><span className="row"><Link className="btn" href={`/map?id=${s.id}`}>장소 보기</Link></span></span></li>)}</ol>
        <div className="row">{heart(sel)}{sel.ours ? <Link className="btn" href={`/courses?id=${sel.id}`}>우리 코스에서 보기</Link> : <button type="button" className="go" disabled={busy} onClick={() => copy(sel)}>{sel.copied ? '한 번 더 내 코스에 담기' : '내 코스에 담기'}</button>}</div>
        {sel.can_pick && <button type="button" disabled={busy} onClick={() => start(async () => { const { error } = await db.rpc('pick_item', { kind: 'course', item: sel.id, on_: !sel.picked }); if (error) setErr(errorText(error)); else change({ ...sel, picked: !sel.picked }) })}>{sel.picked ? '추천에서 내리기' : '추천에 올리기'}</button>}
        {sel.copies > 0 && <p className="s">{sel.copies}명이 담아 갔어요.</p>}{!sel.ours && <Flag kind="course" item={sel.id} onDone={t => { setSel(null); setSay(t); setList(l => l?.filter(x => x.id !== sel.id) ?? null) }} />}</section>
      <CourseReviews key={sel.id} c={sel} onChange={() => load({ course: sel.id }).then(l => l[0] && change(l[0]))} />
    </>
  )
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      <div className="row sp"><span className="row">{([['hot', '인기순'], ['new', '최신순'], ['cheap', '예산 낮은 순']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{n}</button>)}</span><select aria-label="지역" style={{ width: 'auto' }} value={region} onChange={e => setRegion(e.target.value)}><option value="">전국</option>{SIDO.map(s => <option key={s}>{s}</option>)}</select></div>
      <div className="chips" role="group" aria-label="분위기">{VIBES.map(v => <button key={v} type="button" aria-pressed={vibe === v} onClick={() => setVibe(vibe === v ? '' : v)}>{v}</button>)}</div>
      {!list ? <p className="s">불러오는 중이에요…</p> : list.length ? <ol className="crank">{list.map((c, i) => <li key={c.id} className="card">
        <button type="button" className="nm" onClick={() => { setSel(c); setSay(''); scrollTo(0, 0) }}>{sort === 'hot' && <span className="n">{i + 1}</span>}<span style={{ flex: 1, textAlign: 'left' }}><b>{c.title}{c.picked && <> <span className="tag">추천</span></>}</b><span className="s">{name(c)} <Badge n={c.tier} size={16} /> · {[ [...new Set(c.stops.map(s => sidoOf(s.address)).filter(Boolean))].join('·'), `${c.stops.length}곳`].filter(Boolean).join(' · ')}</span><span className="s">{c.stops.map(s => s.name).join(' → ')}</span></span></button>
        <div className="row">{heart(c)}<span className="s">{[won(c.cost), ...c.vibes, c.average && `★ ${c.average} (${c.reviews})`, c.copies > 0 && `담아 간 회원 ${c.copies}명`].filter(Boolean).join(' · ')}</span></div></li>)}</ol>
        : <p className="s" style={{ textAlign: 'center' }}>{vibe || region ? `${[region, vibe].filter(Boolean).join(' · ')} 코스가 아직 없어요.` : '아직 공개된 코스가 없어요. 다녀온 코스를 열어 첫 코스를 공개해보세요.'}</p>}
      <p className="s">{sort === 'cheap' ? '예산을 적은 코스가 낮은 순서로 먼저 나와요. 예산은 올린 회원이 직접 적은 거라 실제와 다를 수 있어요.' : sort === 'new' ? '최근에 공개한 순서예요.' : '운영팀이 고른 추천 코스가 맨 위에 나오고, 그다음은 좋아요가 많은 순서예요. 같으면 많이 담아 간 코스가 먼저 나와요.'}</p>
    </>
  )
}

function CourseReviews({ c, onChange }: { c: PublicCourse; onChange: () => void }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState<Review[] | null>(null), [form, setForm] = useState<{ stars: number; body: string } | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const load = useCallback(async () => { const { data, error } = await db.rpc('course_reviews_of', { course: c.id }); if (error) setErr(errorText(error)); else setList(data as Review[]) }, [db, c.id])
  useEffect(() => { load() }, [load])
  const run = (name: string, args: object, text: string) => start(async () => { const { error } = await db.rpc(name, args); if (error) { setErr(errorText(error)); return } setErr(''); setForm(null); setSay(text); await load(); onChange() })
  const mine = list?.find(r => r.mine)
  return (
    <section className="card" aria-label="코스 후기"><div className="row sp"><h2>코스 후기</h2>{c.average ? <p><b className="gold">★ {c.average}</b> <span className="s">{c.reviews}개</span></p> : <span className="s">아직 후기가 없어요</span>}</div>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {form ? <form className="stack" onSubmit={e => { e.preventDefault(); if (!form.stars) { setErr('별점을 골라주세요.'); return } run('save_course_review', { course: c.id, ...form }, '후기를 남겼어요.') }}><div role="group" aria-label="별점" className="rate">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={n <= form.stars ? 'on' : ''} aria-label={`${n}점`} aria-pressed={form.stars === n} onClick={() => setForm({ ...form, stars: n })}>★</button>)}</div>
        <label>후기 (선택)<textarea rows={3} maxLength={300} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} placeholder="예: 2번 장소는 예약하고 가세요" /></label><p className="s">로그인한 회원 모두가 볼 수 있어요.</p><div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '남기기'}</button><button type="button" onClick={() => { setForm(null); setErr('') }}>취소</button></div></form>
        : !c.ours && list && <button type="button" onClick={() => { setSay(''); setForm({ stars: mine?.stars ?? 0, body: mine?.body ?? '' }) }}>{mine ? '내 후기 고치기' : '후기 쓰기'}</button>}
      {!form && !!list?.length && <ul className="revs">{list.map(r => <li key={r.id}><span className="ava"><CharacterImage value={r.character_key} /></span><div><p><b>{r.nickname}</b> <span className="s">{ago(r.created_at)}</span>{r.hidden && <> <span className="tag">신고로 가려짐</span></>}</p><p><span className="stars" aria-label={`별점 ${r.stars}점`}>{'★'.repeat(r.stars)}<span aria-hidden="true">{'★'.repeat(5 - r.stars)}</span></span></p>{r.body && <p className="body">{r.body}</p>}
        <div className="row">{r.mine ? <button type="button" disabled={busy} onClick={() => run('delete_course_review', { review: r.id }, '후기를 지웠어요.')}>지우기</button> : !r.ours && <Flag kind="course_review" item={r.id} onDone={t => { setSay(t); load() }} />}</div></div></li>)}</ul>}
    </section>
  )
}
