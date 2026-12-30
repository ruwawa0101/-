'use client'
import { useEffect, useState } from 'react'
import { Choose } from './Choose'

const LIST = [['', '휴대폰 따라가기'], ['light', '밝게'], ['dark', '어둡게']] as const
const paint = (t: string) => {
  if (t) document.documentElement.dataset.tone = t; else delete document.documentElement.dataset.tone
  const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  // 기본 테마는 위쪽 분홍 원의 색, 다른 테마는 바탕색에 맞춘다.
  const top = document.documentElement.dataset.skin ? getComputedStyle(document.body).backgroundColor : dark ? '#4a323c' : '#ffe3e7'
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', top))
}
/** 테마를 바꿨을 때 휴대폰 위쪽 색을 다시 맞춘다. */
export const bar = () => paint(document.documentElement.dataset.tone ?? '')
/** 고른 밝기를 휴대폰 위쪽 색에도 맞춘다. 화면 색은 layout의 짧은 코드가 먼저 칠한다. */
export function Tone() {
  useEffect(() => { const { tone, skin } = document.documentElement.dataset; if (tone || skin) paint(tone ?? '') }, [])
  return null
}
export function ToneBox() {
  const [t, setT] = useState<string | null>(null)
  useEffect(() => setT(document.documentElement.dataset.tone ?? ''), [])
  const pick = (v: string) => { setT(v); paint(v); try { if (v) localStorage.setItem('ourly-tone', v); else localStorage.removeItem('ourly-tone') } catch { /* 기억하지 못해도 지금 화면에는 적용된다 */ } }
  return <section className="card" id="tone"><h2>화면 밝기</h2><Choose wide label="화면 밝기" value={t ?? ''} list={LIST as readonly (readonly [string, string])[]} onPick={pick} /><p className="s">이 휴대폰에만 적용돼요. 지도는 늘 밝게 보여요.</p></section>
}
