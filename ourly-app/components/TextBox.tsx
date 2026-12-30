'use client'
import { useEffect, useState } from 'react'
import { TEXT } from '@/lib/skin'
import { Choose } from './Choose'

/** 앱 전체 글씨 크기. layout의 짧은 코드가 다음에 열 때 먼저 맞춘다. */
export function TextBox() {
  const [v, setV] = useState<string | null>(null)
  useEffect(() => setV(document.documentElement.dataset.text ?? ''), [])
  const pick = (k: string) => { setV(k); if (k) document.documentElement.dataset.text = k; else delete document.documentElement.dataset.text; try { if (k) localStorage.setItem('ourly-text', k); else localStorage.removeItem('ourly-text') } catch { /* 기억하지 못해도 지금 화면에는 적용된다 */ } }
  return <section className="card" id="text"><h2>글씨 크기</h2><Choose wide label="글씨 크기" value={v ?? ''} list={TEXT as readonly (readonly [string, string])[]} onPick={pick} /><p className="s">이 휴대폰에만 적용돼요. 고르면 바로 바뀌어요.</p></section>
}
