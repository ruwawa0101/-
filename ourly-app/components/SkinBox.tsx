'use client'
import { useEffect, useState } from 'react'
import { SIMPLE, VARIED } from '@/lib/skin'
import { bar } from './ToneBox'

/** 앱 테마 고르기. 누르면 바로 바뀐다. layout의 짧은 코드가 다음에 열 때 먼저 칠한다. */
export function SkinBox() {
  const [v, setV] = useState<string | null>(null)
  useEffect(() => setV(document.documentElement.dataset.skin ?? ''), [])
  const pick = (k: string) => {
    setV(k); if (k) document.documentElement.dataset.skin = k; else delete document.documentElement.dataset.skin
    bar(); try { if (k) localStorage.setItem('ourly-skin', k); else localStorage.removeItem('ourly-skin') } catch { /* 기억하지 못해도 지금 화면에는 적용된다 */ }
  }
  const set = (title: string, list: typeof SIMPLE | typeof VARIED) => <div className="stack" style={{ gap: 8 }}><b>{title}</b><div className="skins" role="group" aria-label={title}>{list.map(([k, n, bg, go]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => pick(k)}><span style={{ background: bg }}><i style={{ background: go }} /></span>{n}</button>)}</div></div>
  return <section className="card" id="skin"><h2>앱 테마</h2>{set('심플하게', SIMPLE)}{set('다양하게', VARIED)}<p className="s">이 휴대폰에만 적용돼요. 화면 밝기를 어둡게 해도 고른 색이 이어져요.</p></section>
}
