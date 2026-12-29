'use client'
import { useEffect, useState } from 'react'
import { signPhotos, small, withThumbs, type Post } from '@/lib/feed'
import { createClient } from '@/lib/supabase/client'

/** 운영팀이 고른 글 */
export function Picked({ onOpen }: { onOpen: (p: Post, urls: Record<string, string>) => void }) {
  const [list, setList] = useState<Post[]>([]), [urls, setUrls] = useState<Record<string, string>>({})
  useEffect(() => { const db = createClient(); db.rpc('picked_posts').then(async ({ data }) => { const l = (data ?? []) as Post[]; setUrls(await signPhotos(db, withThumbs(l.flatMap(p => p.photos)))); setList(l) }) }, [])
  if (!list.length) return null
  return <section className="card" aria-label="추천 글"><h2>추천 글</h2><div className="shots">{list.map(p => <button key={p.id} type="button" aria-label={`추천 글: ${p.body.slice(0, 20) || p.nickname}`} onClick={() => onOpen(p, urls)}>{p.photos.length ? small(urls, p.photos[0]) && <img src={small(urls, p.photos[0])} alt="" loading="lazy" /> : <img src={`https://i.ytimg.com/vi/${p.videos[0]}/hqdefault.jpg`} alt="" loading="lazy" />}</button>)}</div></section>
}
/** 요즘 많이 쓰는 태그 */
export function TagBar({ tag, onPick }: { tag: string; onPick: (t: string) => void }) {
  const [list, setList] = useState<string[]>([])
  useEffect(() => { createClient().rpc('top_tags').then(({ data }) => setList((data ?? []) as string[])) }, [])
  const all = tag && !list.includes(tag) ? [tag, ...list] : list
  return all.length ? <div className="chips" role="group" aria-label="태그">{all.map(t => <button key={t} type="button" aria-pressed={t === tag} onClick={() => onPick(t === tag ? '' : t)}>#{t}</button>)}</div> : null
}
