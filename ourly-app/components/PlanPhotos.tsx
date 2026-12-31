'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { signPhotos, small, withThumbs } from '@/lib/feed'
import { createClient } from '@/lib/supabase/client'

/** 일정에 붙인 표나 예매 사진. 누르면 화면 가득 보여준다. */
export function PlanPhotos({ paths, title }: { paths: string[]; title: string }) {
  const db = useMemo(() => createClient(), []), [urls, setUrls] = useState<Record<string, string>>({}), box = useRef<HTMLDialogElement>(null), key = paths.join()
  useEffect(() => { let gone = false; signPhotos(db, withThumbs(paths)).then(u => { if (!gone) setUrls(u) }).catch(() => {}); return () => { gone = true } }, [db, key]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = paths.filter(p => urls[p])
  if (!list.length) return null
  const show = (i: number) => { box.current?.showModal(); box.current?.querySelectorAll('img')[i]?.scrollIntoView() }
  return <><div className="tix">{list.map((p, i) => <button key={p} type="button" aria-label={`${title} 사진 ${i + 1} 크게 보기`} onClick={() => show(i)}><img src={small(urls, p)} alt="" /></button>)}</div>
    <dialog ref={box} className="tixbig" aria-label={`${title} 사진`} onClick={() => box.current?.close()}><button type="button">닫기</button>{list.map((p, i) => <img key={p} src={urls[p]} loading="lazy" alt={`${title} 사진 ${i + 1}`} />)}</dialog></>
}
