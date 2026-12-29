'use client'
import { useEffect, useMemo, useState } from 'react'
import { signPhotos, small, withThumbs, type Post } from '@/lib/feed'
import { createClient } from '@/lib/supabase/client'

/** 이 장소에서 찍은 사진. 내가 볼 수 있는 글의 사진만 나온다. */
export function PlacePhotos({ place, name }: { place: string; name: string }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState<string[]>([]), [urls, setUrls] = useState<Record<string, string>>({}), [big, setBig] = useState('')
  useEffect(() => { let gone = false; db.rpc('posts_at', { place }).then(async ({ data }) => { const l = ((data ?? []) as Post[]).filter(p => p.place?.id === place).flatMap(p => p.photos).slice(0, 12), got = await signPhotos(db, withThumbs(l)); if (!gone) { setUrls(got); setList(l) } }); return () => { gone = true } }, [db, place])
  if (!list.length) return null
  return <div className="stack" style={{ gap: 8 }}>{big && <button type="button" className="bigp" aria-label="큰 사진 닫기" onClick={() => setBig('')}><img src={urls[big]} alt={`${name} 사진`} /></button>}<div className="minis" aria-label={`${name}에서 찍은 사진`}>{list.map((f, i) => small(urls, f) && <button key={f} type="button" aria-label={`사진 ${i + 1} 크게 보기`} aria-pressed={big === f} onClick={() => setBig(big === f ? '' : f)}><img src={small(urls, f)} alt="" loading="lazy" /></button>)}</div></div>
}
