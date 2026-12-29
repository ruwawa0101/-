'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { korean } from '@/lib/dates'

export type Past = { title: string; day: string; more: string; shots: { id: string; url: string }[] }
/** 오늘과 날짜가 맞는 지난 기록. 숨기면 오늘은 다시 나오지 않는다. */
export function Memory({ m, today }: { m: Past; today: string }) {
  const [gone, setGone] = useState(false)
  useEffect(() => { try { setGone(localStorage.getItem('ourly-memory') === today) } catch { /* 기억하지 못하면 그냥 보여준다 */ } }, [today])
  if (gone) return null
  return (
    <section className="card past" aria-label="지난 추억">
      <div className="row sp"><h2>{m.title}</h2><button type="button" className="link" onClick={() => { setGone(true); try { localStorage.setItem('ourly-memory', today) } catch { /* 위와 같다 */ } }}>오늘은 숨기기</button></div>
      <div className="shots">{m.shots.map(s => <Link key={s.id} href={`/feed?id=${s.id}`} aria-label={`${korean(m.day)} 사진 보기`}>{s.url && <img src={s.url} alt="" />}</Link>)}</div>
      <p className="s">{+m.day.slice(0, 4)}년 {korean(m.day)}{m.more && ` · ${m.more}`}</p>
    </section>
  )
}
