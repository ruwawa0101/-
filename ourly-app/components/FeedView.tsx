'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { PAGE, signPhotos, type Post } from '@/lib/feed'
import { loadFaces, THEMES, type Face, type Links, type Team } from '@/lib/look'
import type { Place } from '@/lib/place'
import { createClient } from '@/lib/supabase/client'
import type { Us } from './BucketCard'
import { Avatar } from './Avatar'
import { Channels } from './Channels'
import { Comments } from './Comments'
import { Flag } from './Flag'
import { PostForm } from './PostForm'
import { YouTubePreview } from './YouTubePreview'

type Which = 'us' | 'all' | 'follow' | 'member'
type Props = { us: Us; rep: boolean; ours: Place[]; days: number | null; dates: number; today: string; fresh: boolean; at: { id: string; name: string } | null; which: Which; open: string; who?: string; theme?: number; team?: Team | null; links?: Links }
export function FeedView({ us, rep, ours, days, dates, today, fresh, at, which, open, who, theme = 0, team = null, links }: Props) {
  const db = useMemo(() => createClient(), []), router = useRouter(), linked = !!us.partner
  const [tab, setTab] = useState<Which>(which), [posts, setPosts] = useState<Post[] | null>(null), [more, setMore] = useState(false), [urls, setUrls] = useState<Record<string, string>>({})
  const [sel, setSel] = useState(open), [form, setForm] = useState<Post | 'new' | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [asking, ask] = useState(''), [talk, setTalk] = useState(open), [faces, setFaces] = useState<Record<string, Face>>({}), [q, setQ] = useState('')
  // 보기 방식: 3개씩(grid) 또는 하나씩(one). 이 휴대폰에 기억한다.
  const [look, setLook] = useState<'grid' | 'one' | null>(null), mode = look ?? (tab === 'us' ? 'grid' : 'one')
  useEffect(() => { try { const v = localStorage.getItem('ourly-feed'); if (v === 'grid' || v === 'one') setLook(v) } catch { /* 기억하지 못해도 쓸 수 있다 */ } }, [])
  const view = (v: 'grid' | 'one') => { setLook(v); try { localStorage.setItem('ourly-feed', v) } catch { /* 위와 같다 */ } }
  const turn = useRef(0) // 탭을 빨리 바꿔도 늦게 온 답이 섞이지 않게 한다
  const load = useCallback(async (before?: string) => {
    const n = before ? turn.current : ++turn.current
    const { data, error } = await db.rpc('feed', { which: tab, before: before ?? null, size: PAGE, who: who ?? null })
    if (n !== turn.current) return
    if (error) { setErr(errorText(error)); setPosts(p => p ?? []); return }
    const list = data as Post[], [got, who2] = await Promise.all([signPhotos(db, [...list.flatMap(p => [...p.photos, ...(p.team?.avatar ? [p.team.avatar] : [])]), ...(tab === 'us' ? [team?.avatar, team?.cover].filter(x => typeof x === 'string') : [])]), loadFaces(db, [...list.map(p => p.author), ...(tab === 'us' ? [us.me.id, ...(us.partner ? [us.partner.id] : [])] : [])])])
    if (n !== turn.current) return
    setUrls(u => ({ ...u, ...got })); setFaces(f => ({ ...f, ...who2 })); setPosts(p => before ? [...p ?? [], ...list.filter(x => !p?.some(y => y.id === x.id))] : list); setMore(list.length === PAGE); setErr('')
  }, [db, tab, who, us.me.id, us.partner?.id, team?.avatar, team?.cover]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPosts(null); load() }, [load])
  useEffect(() => { if (fresh) { setForm('new'); setSel(''); router.replace('/feed', { scroll: false }) } }, [fresh, router])
  const pick = (t: Which) => { setTab(t); setSel(''); setForm(null); setSay(''); setQ('') }
  const change = (id: string, f: (p: Post) => Post) => setPosts(l => l?.map(p => p.id === id ? f(p) : p) ?? null)
  const drop = (id: string, text: string) => { setPosts(l => l?.filter(p => p.id !== id) ?? null); setSel(''); setSay(text); ask('') }
  const like = async (p: Post) => {
    change(p.id, x => ({ ...x, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) }))
    const { data, error } = await db.rpc('like_post', { post: p.id, on_: !p.liked })
    change(p.id, x => error ? { ...x, liked: p.liked, likes: p.likes } : { ...x, likes: data as number })
  }
  const erase = async (p: Post) => {
    const { data, error } = await db.rpc('delete_post', { post: p.id })
    if (error) { setErr(errorText(error)); return }
    await db.storage.from('photos').remove(data as string[]); drop(p.id, '글을 지웠어요.'); router.refresh()
  }
  const answer = async (p: Post, agree: boolean) => {
    const { error } = await db.rpc('answer_public', { kind: 'post', item: p.id, agree })
    if (error) setErr(errorText(error)); else { change(p.id, x => ({ ...x, waiting: false, is_public: agree })); setSay(agree ? '모두에게 공개했어요.' : '우리만 보기로 돌렸어요.') }
  }
  if (form) return <PostForm key={form === 'new' ? 'new' : form.id} uid={us.me.id} now={form === 'new' ? undefined : form} urls={urls} ours={ours} at={form === 'new' ? at : null} linked={linked} today={today} onClose={() => setForm(null)} onSaved={text => { setForm(null); setSel(''); setSay(text); if (tab === 'us') load(); else setTab('us'); router.refresh(); scrollTo(0, 0) }} />

  const word = q.trim().toLowerCase(), list = (posts ?? []).filter(p => !word || [p.body, p.place?.name, p.place?.address, p.address, p.day, korean(p.day)].join(' ').toLowerCase().includes(word)), wait = (posts ?? []).filter(p => p.waiting && !p.mine)
  const card = (p: Post) => { const t = tab === 'us' ? null : p.team, name = t?.name ?? p.nickname, spot = p.place?.name ?? p.address; return (
    <article className="post" key={p.id}>
      <header className="row" style={{ flexWrap: 'nowrap' }}><Link href={`/member?id=${p.author}`} aria-label={`${name} 프로필`}><Avatar value={p.character_key} face={t ? { url: t.avatar ? urls[t.avatar] ?? '' : '', frame: t.frame } : faces[p.author]} /></Link><div style={{ flex: 1 }}><b>{name}</b><br /><span className="s">{korean(p.day)}{spot && <> · {spot}</>}</span></div>
        {p.ours && <span className="tag">{p.hidden ? '신고로 가려짐' : p.waiting ? '승인 기다리는 중' : p.is_public ? '모두에게' : linked ? '우리만' : '나만'}</span>}</header>
      {p.photos.length > 0 && <div className="slides" tabIndex={p.photos.length > 1 ? 0 : -1} aria-label={`사진 ${p.photos.length}장`}>{p.photos.map((f, i) => urls[f] ? <img key={f} src={urls[f]} loading="lazy" alt={`${name} 사진 ${i + 1}`} /> : <span key={f} className="s">사진을 불러오지 못했어요</span>)}</div>}
      {p.photos.length > 1 && <p className="s" style={{ textAlign: 'center' }}>옆으로 넘겨보세요 · {p.photos.length}장</p>}
      {p.videos.map((v, i) => <YouTubePreview key={v} url={`https://youtu.be/${v}`} title={`${name} 유튜브 영상 ${i + 1}`} />)}
      {p.body && <p className="body" style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>}
      <div className="row"><button type="button" className="like" aria-pressed={p.liked} aria-label={`좋아요 ${p.likes}개`} onClick={() => like(p)}><svg viewBox="0 0 24 24" width="22" height="22" fill={p.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 20.500C5.500 15.500 3 12.300 3 8.700 3 6 5 4 7.500 4 9.400 4 11 5 12 6.800 13 5 14.600 4 16.500 4 19 4 21 6 21 8.700c0 3.600-2.500 6.800-9 11.800Z" /></svg>{p.likes}</button>
        <button type="button" className="like" aria-expanded={talk === p.id} onClick={() => setTalk(talk === p.id ? '' : p.id)}>댓글 {p.comments}</button>
        {p.place && <Link className="btn" href={`/map?id=${p.place.id}`}>장소 보기</Link>}{!p.place && p.address && <Link className="btn" href={`/map?q=${encodeURIComponent(p.address)}`}>주소 보기</Link>}
        {p.mine && <><button type="button" onClick={() => { setForm(p); scrollTo(0, 0) }}>고치기</button><button type="button" onClick={() => ask(p.id)}>지우기</button></>}
        {!p.ours && <Flag kind="post" item={p.id} onDone={text => { drop(p.id, text); if (text.startsWith('차단')) load() }} />}</div>
      {talk === p.id && <Comments post={p.id} onCount={n => change(p.id, x => x.comments === n ? x : { ...x, comments: n })} />}
      {asking === p.id && <div className="stack note"><p>글과 사진을 지울까요? 되돌릴 수 없어요.</p><div className="row"><button type="button" className="go" onClick={() => erase(p)}>지우기</button><button type="button" onClick={() => ask('')}>취소</button></div></div>}
      {rep && p.waiting && !p.mine && <div className="stack note"><p>{p.nickname}님이 모두에게 공개하고 싶어 해요.</p><div className="row"><button type="button" className="go" onClick={() => answer(p, true)}>승인</button><button type="button" onClick={() => answer(p, false)}>우리만 보기</button></div></div>}
    </article>) }
  const show = (l: Post[]) => <>
    <div className="row looks" role="group" aria-label="보기 방식"><button type="button" aria-pressed={mode === 'grid'} onClick={() => view('grid')}><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3 3h5v5H3zM9.500 3h5v5h-5zM16 3h5v5h-5zM3 9.500h5v5H3zM9.500 9.500h5v5h-5zM16 9.500h5v5h-5zM3 16h5v5H3zM9.500 16h5v5h-5zM16 16h5v5h-5z" /></svg>3개씩</button><button type="button" aria-pressed={mode === 'one'} onClick={() => view('one')}><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M5 3h14v12H5zM5 17h14v4H5z" /></svg>하나씩</button></div>
    {mode === 'one' ? <div className="oneby">{l.map(card)}</div> : <div className="shots">{l.map(p => <button key={p.id} type="button" aria-label={`${korean(p.day)} ${p.place?.name ?? ''} 글 보기`} onClick={() => { setSel(p.id); scrollTo(0, 0) }}>{p.photos.length ? urls[p.photos[0]] && <img src={urls[p.photos[0]]} alt="" loading="lazy" /> : <img src={`https://i.ytimg.com/vi/${p.videos[0]}/hqdefault.jpg`} alt="" loading="lazy" />}{p.videos.length > 0 && <em aria-label="영상">▶</em>}{p.photos.length > 1 && <i>{p.photos.length}</i>}</button>)}</div>}
  </>
  const one = sel && posts?.find(p => p.id === sel)
  return (
    <>
      {tab !== 'member' && <div className="tabs" role="group" aria-label="피드">{([['us', linked ? '우리' : '나'], ['all', '모두'], ['follow', '팔로우']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => pick(k)}>{n}</button>)}</div>}
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {one ? <><button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setSel('')}>‹ 전체 보기</button>{card(one)}</> : tab === 'us' ? <>
        <section className="card prof" style={{ backgroundImage: THEMES[team?.theme ?? theme][1], color: '#5b4046' }}>{team?.cover && urls[team.cover] && <img className="pcov" src={urls[team.cover]} alt="" />}<div className="row" style={{ flexWrap: 'nowrap' }}><Avatar big value={us.me.character_key} joy={linked} face={team?.avatar ? { url: urls[team.avatar] ?? '', frame: team.frame } : faces[us.me.id]} />{us.partner && !team?.avatar && <span style={{ marginLeft: -32 }}><Avatar big value={us.partner.character_key} joy face={faces[us.partner.id]} /></span>}
          <div style={{ flex: 1 }}><h2>{team?.name ? team.name : us.partner ? `${us.me.nickname} ♥ ${us.partner.nickname}` : us.me.nickname}</h2><p className="s">{days ? `D+${days.toLocaleString('ko')}` : linked ? '우리의 일상, 함께해요' : '나만의 데이트 기록'}</p>{team?.bio && <p>{team.bio}</p>}</div></div><Channels ig={(team ?? links)?.ig ?? ''} yt={(team ?? links)?.yt ?? ''} />
          <div className="counts"><span><b>{dates}</b>데이트</span><span><b>{posts?.length ?? 0}{more && '+'}</b>게시물</span><span><b>{posts?.reduce((a, p) => a + p.likes, 0) ?? 0}</b>좋아요</span></div><div className="two"><Link className="btn" href="/profile">{linked ? '이름·사진 바꾸기' : '프로필 꾸미기'}</Link><Link className="btn" href={`/member?id=${us.me.id}`}>공개 화면</Link>{team?.name && team.shown && <Link className="btn" style={{ gridColumn: '1 / -1' }} href={`/member?id=${us.me.id}&tab=ask`}>문의함</Link>}</div></section>
        {rep && wait.length > 0 && <div className="note stack"><p>공개 승인을 기다리는 글이 {wait.length}개 있어요.</p><button type="button" onClick={() => setSel(wait[0].id)}>확인하기</button></div>}
        <button type="button" className="go" onClick={() => setForm('new')}>사진·영상 올리기</button>
        {(posts?.length ?? 0) > 0 && <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="우리 글 검색 (내용, 장소, 날짜)" aria-label="우리 글 검색" />}
        {!posts ? <p className="s">불러오는 중이에요…</p> : list.length ? show(list)
          : <p className="s" style={{ textAlign: 'center' }}>{posts.length ? '찾는 글이 없어요.' : '첫 데이트 사진을 올려보세요. 처음에는 우리만 볼 수 있어요.'}</p>}
      </> : !posts ? <p className="s">불러오는 중이에요…</p> : posts.length ? show(posts) : <p className="s" style={{ textAlign: 'center' }}>{tab === 'follow' ? '팔로우한 회원의 글이 여기에 모여요. 글 위의 캐릭터를 누르면 프로필이 나와요.' : tab === 'member' ? '아직 공개한 글이 없어요.' : '아직 공개된 글이 없어요. 첫 글을 올려보세요.'}</p>}
      {more && !one && <button type="button" onClick={() => load(posts!.at(-1)!.created_at)}>더 보기</button>}
    </>
  )
}
