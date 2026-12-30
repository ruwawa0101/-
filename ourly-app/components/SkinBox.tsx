'use client'
import { useEffect, useState } from 'react'
import { CONCEPT, FONTS, fontUrl, SIMPLE, VARIED } from '@/lib/skin'
import { bar } from './ToneBox'

/** 앱 테마 고르기. 누르면 바로 바뀐다. layout의 짧은 코드가 다음에 열 때 먼저 칠한다. */
export function SkinBox() {
  const [v, setV] = useState<string | null>(null)
  useEffect(() => {
    setV(document.documentElement.dataset.skin ?? '')
    // 미리보기와 고른 테마에 쓸 글씨체. 이 화면에 왔을 때만 받는다.
    if (document.getElementById('skin-fonts')) return
    const l = document.createElement('link'); l.id = 'skin-fonts'; l.rel = 'stylesheet'; l.href = fontUrl(Object.values(FONTS)); document.head.append(l)
  }, [])
  const pick = (k: string) => {
    setV(k); if (k) document.documentElement.dataset.skin = k; else delete document.documentElement.dataset.skin
    bar(); try { if (k) localStorage.setItem('ourly-skin', k); else localStorage.removeItem('ourly-skin') } catch { /* 기억하지 못해도 지금 화면에는 적용된다 */ }
  }
  const set = (title: string, list: typeof SIMPLE | typeof VARIED) => <div className="stack" style={{ gap: 8 }}><b>{title}</b><div className="skins" role="group" aria-label={title}>{list.map(([k, n, bg, go]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => pick(k)}><span style={{ background: bg }}><i style={{ background: go }} /></span>{n}</button>)}</div></div>
  const css = (s: string) => Object.fromEntries(s.split(';').filter(Boolean).map(x => { const [k, ...r] = x.split(':'); return [k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()), r.join(':')] }))
  return <section className="card" id="skin"><h2>앱 테마</h2><div className="stack" style={{ gap: 8 }}><b>분위기까지 바꾸기</b><div className="skins big" role="group" aria-label="분위기까지 바꾸기">{CONCEPT.map(([k, n, bg, card, ink, box, font]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => pick(k)}><span style={{ background: bg }}><em aria-hidden="true" style={{ background: card, color: ink, fontFamily: font, ...css(box) }}>우리</em></span>{n}</button>)}</div></div>{set('심플하게', SIMPLE)}{set('다양하게', VARIED)}<p className="s">이 휴대폰에만 적용돼요. 필름과 밤하늘은 늘 어두운 화면이에요.</p></section>
}
