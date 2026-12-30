'use client'
import { useEffect, useState } from 'react'
import { Choose } from './Choose'

const LIST = [['', '우리'], ['/map', '지도'], ['/feed', '피드']] as const
/** 앱을 열 때 처음 보이는 화면. layout의 짧은 코드가 읽는다. */
export function StartBox() {
  const [v, setV] = useState<string | null>(null)
  useEffect(() => { try { setV(localStorage.getItem('ourly-first') ?? '') } catch { setV('') } }, [])
  const pick = (x: string) => { setV(x); try { if (x) localStorage.setItem('ourly-first', x); else localStorage.removeItem('ourly-first') } catch { /* 기억하지 못하면 우리 화면이 열린다 */ } }
  return <section className="card" id="first"><h2>앱을 열 때 첫 화면</h2><Choose wide label="첫 화면" value={v ?? ''} list={LIST as readonly (readonly [string, string])[]} onPick={pick} /><p className="s">이 휴대폰에만 적용돼요. 다음에 앱을 열 때부터 바뀌어요.</p></section>
}
