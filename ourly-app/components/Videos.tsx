'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { errorText } from '@/lib/errors'
import { signPhotos, type Post } from '@/lib/feed'
import { loadFaces, type Face } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'

const SIZE = 10
/** 영상이 있는 글을 위아래로 넘겨 본다. 지금 보는 영상 하나만 재생기를 불러온다. */
export function Videos() {
  const db = useMemo(() => createClient(), []), box = useRef<HTMLDivElement>(null), [list, setList] = useState<Post[] | null>(null), [more, setMore] = useState(false), [faces, setFaces] = useState<Record<string, Face>>({}), [urls, setUrls] = useState<Record<string, string>>({}), [at, setAt] = useState(''), [err, setErr] = useState(''), wait = useRef(false)
  const load = useCallback(async (before: string | null) => {
    if (wait.current) return; wait.current = true
    const { data, error } = await db.rpc('video_feed', { before, size: SIZE })
    if (error) { setErr(errorText(error)); setList(l => l ?? []) } else {
      const l = data as Post[], [f, u] = await Promise.all([loadFaces(db, l.map(p => p.author)), signPhotos(db, l.flatMap(p => p.team?.avatar ?? []))])
      setFaces(x => ({ ...x, ...f })); setUrls(x => ({ ...x, ...u })); setMore(l.length === SIZE); setList(o => before ? [...o ?? [], ...l.filter(p => !o?.some(y => y.id === p.id))] : l); if (!before && l[0]) setAt(`${l[0].id}0`)
    }
    wait.current = false
  }, [db])
  useEffect(() => { load(null) }, [load])
  const items = (list ?? []).flatMap(p => p.videos.map((v, i) => ({ key: `${p.id}${i}`, p, v }))), last = list?.at(-1)?.created_at
  useEffect(() => {
    if (!box.current) return
    const o = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const k = (e.target as HTMLElement).dataset.k!; setAt(k); if (more && last && items.findIndex(x => x.key === k) >= items.length - 3) load(last) }), { root: box.current, threshold: .6 })
    box.current.querySelectorAll('[data-k]').forEach(x => o.observe(x)); return () => o.disconnect()
  }, [items.length, more, last, load]) // eslint-disable-line react-hooks/exhaustive-deps
  const like = async (p: Post) => { const set = (x: Partial<Post>) => setList(l => l?.map(y => y.id === p.id ? { ...y, ...x } : y) ?? null); set({ liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) }); const { data, error } = await db.rpc('like_post', { post: p.id, on_: !p.liked }); set(error ? { liked: p.liked, likes: p.likes } : { likes: data as number }) }
  return (
    <main className="reel"><Link className="btn back" href="/feed?tab=all" aria-label="피드로">‹</Link>
      {!list ? <p className="mid">불러오는 중이에요…</p> : !items.length ? <div className="mid stack"><p>{err || '아직 볼 영상이 없어요.'}</p><Link className="btn go" href="/feed?new=1">유튜브 영상 올리기</Link></div>
        : <div className="reels" ref={box}>{items.map(({ key, p, v }) => { const t = p.ours ? null : p.team, name = t?.name ?? p.nickname; return <section key={key} data-k={key} aria-label={`${name}님의 영상`}>
          <div className="scr">{at === key ? <iframe src={`https://www.youtube-nocookie.com/embed/${v}?playsinline=1&rel=0`} title={`${name}님의 영상`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <img src={`https://i.ytimg.com/vi/${v}/hqdefault.jpg`} alt="" loading="lazy" />}</div>
          <div className="cap"><Link className="row" style={{ flexWrap: 'nowrap' }} href={`/member?id=${p.author}`}><Avatar value={p.character_key} face={t ? { url: t.avatar ? urls[t.avatar] ?? '' : '', frame: t.frame } : faces[p.author]} /><b>{name}</b>{p.ad && <span className="tag ad">광고</span>}</Link>{p.body && <p className="two2">{p.body}</p>}
            <div className="row"><button type="button" className="like" aria-pressed={p.liked} aria-label={`좋아요 ${p.likes}개`} onClick={() => like(p)}>♥ {p.likes}</button>{p.place && <Link className="btn" href={`/map?id=${p.place.id}`}>{p.place.name}</Link>}</div></div></section> })}</div>}
    </main>
  )
}
