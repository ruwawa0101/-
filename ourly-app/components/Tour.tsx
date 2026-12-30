'use client'
import { useState } from 'react'
import Link from 'next/link'

const CARDS = [
  ['장소', '가고 싶은 곳을 담아요', '지도에서 찾고 저장하세요. 다녀온 날도 남길 수 있어요.', 'M12 21c-5-6-7-8.500-7-12a7 7 0 0 1 14 0c0 3.500-2 6-7 12ZM12 11.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z', '#fde6e2'],
  ['코스', '여러 곳을 하나로 이어요', '갈 순서를 정해 저장하면 하루 일정이 한눈에 보여요.', 'M6 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM18 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM8.500 18H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6', '#e2eefc'],
  ['점령', '다녀온 동네를 차지해요', '다녀온 곳을 피드에 올리고 좋아요를 받으면 점수가 쌓여요. 점수가 가장 높으면 그 동네의 주인이 돼요.', 'M6 21V4M6 5h11l-2.500 4L17 13H6', '#fdf0cb'],
]
/** 가입한 직후 한 번만 보여주는 안내 세 장. */
export function Tour({ next }: { next: string }) {
  const [at, setAt] = useState(0), [name, title, body, icon, color] = CARDS[at], last = at === CARDS.length - 1
  return (
    <section className="stack" aria-live="polite">
      <div className="tour" style={{ background: color }}><svg viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#cf3d68" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg></div>
      <p className="s">{name} · {at + 1}/{CARDS.length}</p><h1>{title}</h1><p>{body}</p>
      {last ? <Link className="btn go" href={next} replace>시작하기</Link> : <button type="button" className="go" onClick={() => setAt(at + 1)}>다음</button>}
      {!last && <Link className="btn" href={next} replace>건너뛰기</Link>}
    </section>
  )
}
