'use client'
import { tone } from '@/lib/kinds'
import type { Place } from '@/lib/place'
import { spread } from '@/lib/recent'
import { CatIcon } from './CatIcon'
import { useKinds } from './Kinds'

/** 홈에 보이는 그림 지도. 네이버 지도를 부르지 않아 홈을 열어도 지도 사용량이 늘지 않는다. */
export function MiniMap({ places }: { places: Place[] }) {
  const pins = spread(places), { of } = useKinds()
  return (
    <div className="mini" aria-hidden="true">
      <svg viewBox="0 0 358 180" preserveAspectRatio="none"><path d="M-10 140C70 120 90 170 190 150S330 110 370 130V190H-10Z" fill="light-dark(#dcebfb,#2c3b4c)" /><path d="M70-10 130 90 260 130 370 175M-10 60 130 90M130 90 210-10M260 130 300-10" fill="none" stroke="light-dark(#fff,#4a3a41)" strokeWidth="7" /></svg>
      {pins.map(({ place: p, x, y }) => <span key={p.id} style={{ left: `${x}%`, top: `${y}%`, ...tone(of(p.category).color) }}><CatIcon icon={of(p.category).icon} size={20} /></span>)}
    </div>
  )
}
