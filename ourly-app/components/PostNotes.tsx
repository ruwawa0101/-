'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { korean, monthOf } from '@/lib/dates'
import { signPhotos, small, withThumbs, type Post } from '@/lib/feed'
import { loadFaces, type Face } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import { Badge } from './Badge'
import { Avatar } from './Avatar'
import { Flag } from './Flag'
import { YouTubePreview } from './YouTubePreview'

/** 장소나 주소에 이어진 피드 글을 후기처럼 보여준다. 글이 없으면 아무것도 나오지 않는다. */
export function PostNotes({ place, q, title }: { place?: string; q?: string; title: string }) {
  const db = useMemo(() => createClient(), []), [posts, setPosts] = useState<Post[]>([]), [urls, setUrls] = useState<Record<string, string>>({}), [faces, setFaces] = useState<Record<string, Face>>({}), [all, setAll] = useState(false), [say, setSay] = useState('')
  useEffect(() => {
    let gone = false
    const t = setTimeout(async () => {
      const { data } = place ? await db.rpc('posts_at', { place }) : await db.rpc('search_posts', { q: q ?? '' })
      const list = (data ?? []) as Post[], [got, who] = await Promise.all([signPhotos(db, list.flatMap(p => [...withThumbs(p.photos), ...(p.team?.avatar ? [p.team.avatar] : [])])), loadFaces(db, list.map(p => p.author))])
      if (!gone) { setPosts(list); setUrls(got); setFaces(who); setAll(false); setSay('') }
    }, place ? 0 : 350)
    return () => { gone = true; clearTimeout(t) }
  }, [db, place, q])
  if (!posts.length) return say ? <p role="status">{say}</p> : null
  return (
    <section className="card" aria-label={title}>
      <div className="row sp"><h2>{title}</h2><span className="s">{posts.length}개</span></div>{say && <p role="status">{say}</p>}
      <ul className="revs">{posts.slice(0, all ? 20 : 3).map(p => { const t = p.ours ? null : p.team; return <li key={p.id}>
        <Link href={`/member?id=${p.author}`} aria-label={`${t?.name ?? p.nickname} 프로필`}><Avatar value={p.character_key} face={t ? { url: t.avatar ? urls[t.avatar] ?? '' : '', frame: t.frame } : faces[p.author]} /></Link>
        <div><p><b>{t?.name ?? p.nickname}</b> <Badge n={p.tier} /> {p.ad && <span className="tag ad">광고</span>} {p.ours && !p.is_public && <span className="tag">우리만 보기</span>}</p><p className="s">{p.ours ? korean(p.day) : monthOf(p.day)} · {p.place?.name ?? p.address}</p>
          {p.photos.length > 0 && <div className="minis">{p.photos.map((f, i) => small(urls, f) && <img key={f} src={small(urls, f)} alt={`사진 ${i + 1}`} loading="lazy" />)}</div>}
          {p.videos.map(v => <YouTubePreview key={v} url={`https://youtu.be/${v}`} />)}{p.body && <p className="body" style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>}
          {!p.ours && <Flag kind="post" item={p.id} onDone={text => { setPosts(l => l.filter(x => x.id !== p.id)); setSay(text) }} />}</div></li> })}</ul>
      {posts.length > 3 && !all && <button type="button" onClick={() => setAll(true)}>모두 보기</button>}
    </section>
  )
}
