'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { HOME, HOME_COOKIE, readHome, writeHome } from '@/lib/order'

const NAME = Object.fromEntries(HOME) as Record<string, string>
/** 우리 탭의 칸 순서와 숨기기. 서버가 처음부터 고른 순서로 그리도록 쿠키에 둔다. */
export function OrderBox() {
  const router = useRouter(), [list, setList] = useState(() => readHome()), [said, setSaid] = useState(''), box = useRef<HTMLUListElement>(null)
  useEffect(() => setList(readHome(document.cookie.match(new RegExp(`(?:^|; )${HOME_COOKIE}=([^;]*)`))?.[1])), [])
  const keep = (next: typeof list, text: string) => { setList(next); setSaid(text); document.cookie = `${HOME_COOKIE}=${writeHome(next)}; path=/; max-age=31536000; samesite=lax`; router.refresh() }
  const move = (i: number, by: number) => {
    const next = [...list], [it] = next.splice(i, 1); next.splice(i + by, 0, it); keep(next, `${NAME[it.key]}, ${i + by + 1}번째`)
    // 이어서 누를 수 있게 옮긴 칸의 버튼을 따라간다.
    requestAnimationFrame(() => { const b = box.current?.children[i + by]?.querySelectorAll('button'); (b?.[by < 0 ? 0 : 1].disabled ? b?.[by < 0 ? 1 : 0] : b?.[by < 0 ? 0 : 1])?.focus({ preventScroll: true }) })
  }
  return <section className="card" id="order"><h2>우리 탭 순서</h2><p className="s">화살표로 옮기고, 안 쓰는 칸은 체크를 빼서 숨겨요. 누르면 바로 저장돼요.</p>
    <ul className="order" ref={box}>{list.map((o, i) => <li key={o.key} className="row sp"><label className="check"><input type="checkbox" checked={o.on} onChange={() => keep(list.map(x => x.key === o.key ? { ...x, on: !x.on } : x), `${NAME[o.key]} ${o.on ? '숨김' : '보임'}`)} /><span className={o.on ? '' : 's'}>{NAME[o.key]}</span></label>
      <span className="row"><button type="button" aria-label={`${NAME[o.key]} 위로`} disabled={!i} onClick={() => move(i, -1)}>↑</button><button type="button" aria-label={`${NAME[o.key]} 아래로`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button></span></li>)}</ul>
    <p className="sr" role="status">{said}</p>
    <div className="row"><Link className="btn go" href="/">우리 탭에서 보기</Link><button type="button" onClick={() => keep(readHome(), '처음 순서로 바꿈')}>처음 순서로</button></div><p className="s">이 휴대폰에만 적용돼요.</p></section>
}
