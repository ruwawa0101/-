'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type Shape = { n?: string; r: string; x: number; y: number; b: [number, number, number, number]; d: string }
type View = { x: number; y: number; w: number }
const ALL: View = { x: 2700, y: 700, w: 7900 }, TALL = 137 / 79, MAX = 16
/** 화면이 지도 밖으로 나가지 않게 한다. */
const keep = (v: View): View => { const w = Math.min(ALL.w, Math.max(ALL.w / MAX, v.w)); return { w, x: Math.min(ALL.x + ALL.w - w, Math.max(ALL.x, v.x)), y: Math.min(ALL.y + (ALL.w - w) * TALL, Math.max(ALL.y, v.y)) } }
const fit = (bs: Shape['b'][]): View => {
  const x0 = Math.min(...bs.map(b => b[0])), y0 = Math.min(...bs.map(b => b[1])), x1 = Math.max(...bs.map(b => b[0] + b[2])), y1 = Math.max(...bs.map(b => b[1] + b[3])), w = Math.max(x1 - x0, (y1 - y0) / TALL) * 1.12
  return keep({ w, x: (x0 + x1 - w) / 2, y: (y0 + y1 - w * TALL) / 2 })
}
type Props = { label: string; sel: string; fill: (region: string) => string; onPick: (region: string) => void; mark?: (region: string) => ReactNode; note?: (region: string) => string }
/** 두 손가락, 휠, 버튼으로 확대하는 우리나라 지도. 조금 확대하면 시·군·구가 나온다. */
export function KoreaMap({ label, sel, fill, onPick, mark, note }: Props) {
  const [big, setBig] = useState<Shape[]>([]), [small, setSmall] = useState<Shape[]>([]), [v, setV] = useState(ALL), box = useRef<HTMLDivElement>(null), now = useRef(v), hands = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(false), was = useRef(sel)
  useEffect(() => { now.current = v }, [v])
  useEffect(() => { fetch('/korea.json').then(r => r.json()).then(setBig, () => {}); fetch('/towns.json').then(r => r.json()).then(setSmall, () => {}) }, [])
  const zoom = ALL.w / v.w, near = zoom >= 1.9 && small.length > 0, sido = sel.split(' ')[0]
  // 한 점(cx, cy는 0~1)을 그대로 두고 k배로 키운다.
  const scale = useCallback((k: number, cx = .5, cy = .5) => setV(o => { const w = Math.min(ALL.w, Math.max(ALL.w / MAX, o.w / k)); return keep({ w, x: o.x + (o.w - w) * cx, y: o.y + (o.w - w) * TALL * cy }) }), [])
  // 고른 지역이 바뀌면 그곳으로 간다. 처음 열 때는 전국을 보여준다.
  useEffect(() => {
    if (was.current === sel || !big.length) return
    was.current = sel
    const area = big.filter(s => s.r === sel.split(' ')[0]), town = small.find(s => s.r === sel), o = now.current
    if (!area.length) { setV(ALL); return }
    if (!town) { setV(fit(area.map(s => s.b))); return }
    if (ALL.w / o.w < 1.9 || town.x < o.x || town.x > o.x + o.w || town.y < o.y || town.y > o.y + o.w * TALL) setV(fit(area.map(s => s.b)))
  }, [sel, big, small])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const wheel = (e: WheelEvent) => { const k = Math.exp(-e.deltaY / 400); if (k < 1 && now.current.w >= ALL.w) return; e.preventDefault(); const r = el.getBoundingClientRect(); scale(k, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [scale])
  const down = (e: React.PointerEvent) => { if (!hands.current.size) moved.current = false; hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }
  const move = (e: React.PointerEvent) => {
    const all = hands.current, me = all.get(e.pointerId), r = box.current!.getBoundingClientRect()
    if (!me) return
    const to = { x: e.clientX, y: e.clientY }, other = [...all].find(([id]) => id !== e.pointerId)?.[1], dx = to.x - me.x, dy = to.y - me.y
    if (!moved.current && !other && Math.hypot(dx, dy) < 6) return
    moved.current = true; box.current!.setPointerCapture(e.pointerId); all.set(e.pointerId, to)
    if (other) scale(Math.hypot(to.x - other.x, to.y - other.y) / (Math.hypot(me.x - other.x, me.y - other.y) || 1), ((to.x + other.x) / 2 - r.left) / r.width, ((to.y + other.y) / 2 - r.top) / r.height)
    setV(o => keep({ ...o, x: o.x - dx / r.width * o.w / (other ? 2 : 1), y: o.y - dy / r.height * o.w * TALL / (other ? 2 : 1) }))
  }
  const up = (e: React.PointerEvent) => { hands.current.delete(e.pointerId) }
  // 시·도를 누르면 이미 고른 곳이라도 그곳으로 확대한다.
  const pick = (r: string) => { if (moved.current) return; if (!r.includes(' ')) { setV(fit(big.filter(s => s.r === r).map(s => s.b))); was.current = r } onPick(r) }
  const inside = (s: Shape) => s.x > v.x && s.x < v.x + v.w && s.y > v.y && s.y < v.y + v.w * TALL
  const names = near ? [...small.filter(s => inside(s) && s.b[2] / v.w > .1), ...big.filter(s => s.r === '세종' && inside(s))] : big.filter(s => !(s.r === '전남광주' && s.n === '광주'))
  const size = v.w * (near ? .034 : .038)
  return (
    <div className="korea">
      <div className="land" ref={box} style={{ touchAction: zoom > 1.01 ? 'none' : 'pan-y' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        <svg viewBox={`${v.x} ${v.y} ${v.w} ${v.w * TALL}`} role="img" aria-label={label}>
          {big.map(s => <path key={s.n} d={s.d} fill={near && s.r !== '세종' ? '#ffffff' : fill(s.r)} stroke="var(--sub)" strokeWidth=".7" vectorEffect="non-scaling-stroke" onClick={() => pick(s.r)} />)}
          {near && small.map(s => <path key={s.r} d={s.d} fill={fill(s.r)} stroke="var(--sub)" strokeWidth=".6" vectorEffect="non-scaling-stroke" onClick={() => pick(s.r)} />)}
          {near && big.map(s => <path key={s.n} d={s.d} fill="none" stroke="var(--sub)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" pointerEvents="none" />)}
          {(near && sel.includes(' ') ? small.filter(s => s.r === sel) : big.filter(s => s.r === sido)).map(s => <path key={s.n ?? s.r} d={s.d} fill="none" stroke="var(--red)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" pointerEvents="none" />)}
          {names.map(s => <text key={s.n ?? s.r} x={s.x} y={s.y + (mark?.(s.r) ? size * 1.4 : size * .37)} fontSize={size} strokeWidth={size * .3} pointerEvents="none">{s.r.split(' ').at(-1)}{note?.(s.r) ?? ''}</text>)}</svg>
        {mark && names.map(s => { const m = mark(s.r); return m && inside(s) && <span key={s.n ?? s.r} className="pin" style={{ left: `${(s.x - v.x) / v.w * 100}%`, top: `${(s.y - v.y) / (v.w * TALL) * 100}%` }} aria-hidden="true">{m}</span> })}</div>
      <div className="zoom"><button type="button" aria-label="지도 확대" disabled={v.w <= ALL.w / MAX} onClick={() => scale(1.8)}>+</button><button type="button" aria-label="지도 축소" disabled={v.w >= ALL.w} onClick={() => scale(1 / 1.8)}>−</button>{zoom > 1.01 && <button type="button" className="all" onClick={() => setV(ALL)}>전국</button>}</div>
    </div>
  )
}
