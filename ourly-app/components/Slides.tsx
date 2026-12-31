'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { axisOf, nextSlide } from '@/lib/swipe'

/** 옆으로 넘기는 사진. 손가락, 화살표, 키보드, 마우스 끌기로 넘긴다. */
export function Slides({ photos, urls, name }: { photos: string[]; urls: Record<string, string>; name: string }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), many = photos.length > 1
  const run = useRef({ to: 0, frame: 0 })
  // 옮기는 움직임을 직접 그린다. 휴대폰마다 다른 자동 스크롤과 엇갈려 되돌아가지 않게 한다.
  const go = useCallback((i: number) => {
    const e = box.current, r = run.current
    if (!e) return
    cancelAnimationFrame(r.frame); r.to = i; e.style.scrollSnapType = 'none'
    const a = e.scrollLeft, b = i * e.clientWidth, t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260
    const step = (now: number) => {
      const k = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1
      e.scrollLeft = a + (b - a) * (1 - (1 - k) ** 3)
      if (k < 1) r.frame = requestAnimationFrame(step); else { r.frame = 0; e.scrollLeft = i * e.clientWidth; e.style.scrollSnapType = '' }
    }
    r.frame = requestAnimationFrame(step)
  }, [])
  // 손가락으로 넘기기. 아이폰이 중간에 손길을 끊어도(touchcancel) 끈 만큼 보고 넘긴다.
  useEffect(() => {
    const e = box.current, r = run.current
    if (!e || !many) return
    let on = false, axis = '', x = 0, y = 0, left = 0, from = 0, t0 = 0, last = 0
    const start = (v: TouchEvent) => {
      if (v.touches.length > 1) { if (axis === 'x') go(from); on = false; axis = ''; return } // 두 손가락은 확대
      on = true; axis = ''; x = last = v.touches[0].clientX; y = v.touches[0].clientY; t0 = v.timeStamp
      from = r.frame ? r.to : Math.round(e.scrollLeft / (e.clientWidth || 1))
    }
    const move = (v: TouchEvent) => {
      if (!on) return
      const c = v.touches[0]
      if (!axis) { axis = axisOf(c.clientX - x, c.clientY - y); if (axis === 'y') { on = false; return } if (axis) { cancelAnimationFrame(r.frame); r.frame = 0; e.style.scrollSnapType = 'none'; left = e.scrollLeft; x = c.clientX } }
      if (axis !== 'x') return
      if (v.cancelable) v.preventDefault()
      last = c.clientX; e.scrollLeft = left - (last - x)
    }
    const end = (v: TouchEvent) => { if (on && axis === 'x') go(nextSlide(from, x - last, e.clientWidth, v.timeStamp - t0, e.children.length)); on = false; axis = '' }
    e.addEventListener('touchstart', start, { passive: true }); e.addEventListener('touchmove', move, { passive: false }); e.addEventListener('touchend', end); e.addEventListener('touchcancel', end)
    return () => { cancelAnimationFrame(r.frame); e.removeEventListener('touchstart', start); e.removeEventListener('touchmove', move); e.removeEventListener('touchend', end); e.removeEventListener('touchcancel', end) }
  }, [many, go])
  return (
    <div className="slidebox">
      <div className="slides" ref={box} tabIndex={many ? 0 : -1} aria-label={`사진 ${photos.length}장`} onScroll={e => setAt(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}
        onKeyDown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d && many) { e.preventDefault(); go(Math.min(photos.length - 1, Math.max(0, at + d))) } }}>
        {photos.map((f, i) => urls[f] ? <img key={f} src={urls[f]} loading="lazy" draggable={false} alt={`${name} 사진 ${i + 1}`} /> : <span key={f} className="s">사진을 불러오지 못했어요</span>)}</div>
      {many && <>{at > 0 && <button type="button" className="prev" aria-label="이전 사진" onClick={() => go(at - 1)}>‹</button>}{at < photos.length - 1 && <button type="button" className="next" aria-label="다음 사진" onClick={() => go(at + 1)}>›</button>}
        <span className="count">{at + 1}/{photos.length}</span><span className="dots" aria-hidden="true">{photos.map((f, i) => <i key={f} className={i === at ? 'on' : ''} />)}</span></>}
    </div>
  )
}
