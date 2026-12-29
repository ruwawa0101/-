'use client'
import { useRef, useState } from 'react'

/** 옆으로 넘기는 사진. 손가락, 화살표, 키보드, 마우스 끌기로 넘긴다. */
export function Slides({ photos, urls, name }: { photos: string[]; urls: Record<string, string>; name: string }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), many = photos.length > 1
  const go = (i: number) => { const e = box.current; if (e) e.scrollTo({ left: i * e.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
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
