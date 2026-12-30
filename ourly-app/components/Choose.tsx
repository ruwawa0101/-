'use client'
import { useEffect, useRef } from 'react'

type Item<T> = readonly [T, string]
/** 하나만 고르는 칸. 화살표를 누르면 목록이 나온다. wide는 칸을 꽉 채우고, filter는 첫 항목이 아닌 것을 골랐을 때 진하게 보인다. */
export function Choose<T>({ label, value, list, onPick, disabled, wide, filter, show }: { label: string; value: T; list: readonly Item<T>[]; onPick: (v: T) => void; disabled?: boolean; wide?: boolean; filter?: boolean; show?: boolean }) {
  const at = list.findIndex(([v]) => v === value), box = <select className={`choose${wide ? ' wide' : ''}${filter && at > 0 ? ' on' : ''}`} aria-label={show ? undefined : label} value={at} disabled={disabled} onChange={e => onPick(list[+e.target.value][0])}>{at < 0 && <option value={-1} disabled>골라주세요</option>}{list.map(([, n], i) => <option key={n} value={i}>{n}</option>)}</select>
  return show ? <label>{label}{box}</label> : box
}
/** 여러 개 고르는 칸. 고른 것을 한 줄로 보여주고, 누르면 목록이 펼쳐진다. */
export function Many<T>({ label, value, list, onPick, disabled, max = Infinity, none = '고르지 않음' }: { label: string; value: readonly T[]; list: readonly Item<T>[]; onPick: (v: T[]) => void; disabled?: boolean; max?: number; none?: string }) {
  const box = useRef<HTMLDetailsElement>(null), on = list.filter(([v]) => value.includes(v))
  useEffect(() => { const shut = (e: Event) => { if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false }; document.addEventListener('pointerdown', shut); return () => document.removeEventListener('pointerdown', shut) }, [])
  return <details className="many" ref={box}><summary className="choose wide" aria-label={`${label}: ${on.map(([, n]) => n).join(', ') || none}`}>{on.map(([, n]) => n).join(', ') || <span className="s">{none}</span>}</summary>
    <div role="group" aria-label={label}>{list.map(([v, n]) => { const got = value.includes(v); return <label key={n} className="check"><input type="checkbox" checked={got} disabled={disabled || (!got && value.length >= max)} onChange={() => onPick(got ? value.filter(x => x !== v) : [...value, v])} />{n}</label> })}</div></details>
}
