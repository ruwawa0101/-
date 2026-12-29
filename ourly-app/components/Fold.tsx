'use client'
import { useEffect, useState, type ReactNode } from 'react'

const KEY = 'ourly-fold'
const read = (): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {} } catch { return {} } }
/** 접었는지 이 휴대폰에 기억한다. 화면마다 다른 이름을 쓴다. */
export function useFold(id: string, first: boolean) {
  const [open, setOpen] = useState(first)
  useEffect(() => { const v = read()[id]; if (typeof v === 'boolean') setOpen(v) }, [id])
  return [open, (v: boolean) => { setOpen(v); try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: v })) } catch { /* 기억하지 못해도 접을 수 있다 */ } }] as const
}
/** 제목을 눌러 접고 펴는 칸. note는 접었을 때도 보이는 한 줄이다. */
export function Fold({ id, title, note, first = false, children }: { id: string; title: string; note?: ReactNode; first?: boolean; children: ReactNode }) {
  const [open, set] = useFold(id, first)
  return <section className="card fold" id={id}><h2><button type="button" aria-expanded={open} onClick={() => set(!open)}><span>{title}{!open && note && <small className="s">{note}</small>}</span><i aria-hidden="true" /></button></h2>{open && children}</section>
}
