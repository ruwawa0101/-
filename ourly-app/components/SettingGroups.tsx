'use client'
import { useEffect, useState, type ReactNode } from 'react'

/** ids: 주소의 #이름으로 바로 열 수 있는 곳. now: 지금 봐야 할 것이 있어 펼쳐서 보여준다. */
export type Group = { id: string; title: string; note: string; ids?: string[]; now?: boolean; node: ReactNode }
const KEY = 'ourly-settings'
/** 마이 화면을 묶음으로 접고 편다. 펼쳐둔 것은 이 휴대폰에 기억한다. */
export function SettingGroups({ groups }: { groups: Group[] }) {
  const [open, setOpen] = useState<string[]>(['me', ...groups.filter(g => g.now).map(g => g.id)])
  useEffect(() => {
    let v = ['me']
    try { const x = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (Array.isArray(x)) v = x } catch { /* 기억하지 못해도 쓸 수 있다 */ }
    const hash = location.hash.slice(1), to = groups.find(g => hash && (g.id === hash || g.ids?.includes(hash)))
    setOpen([...new Set([...v, ...groups.filter(g => g.now).map(g => g.id), ...(to ? [to.id] : [])])])
    if (to) setTimeout(() => document.getElementById(hash === to.id ? `g-${hash}` : hash)?.scrollIntoView(), 60)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const keep = (v: string[]) => { setOpen(v); try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* 위와 같다 */ } }
  const all = groups.every(g => open.includes(g.id))
  return (
    <>
      <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" onClick={() => keep(all ? [] : groups.map(g => g.id))}>{all ? '모두 접기' : '모두 펼치기'}</button></div>
      {groups.map(g => { const on = open.includes(g.id); return (
        <div key={g.id} id={`g-${g.id}`} className="sg"><button type="button" className="gh" aria-expanded={on} aria-controls={`gb-${g.id}`} onClick={() => keep(on ? open.filter(x => x !== g.id) : [...open, g.id])}><span className="x"><b>{g.title}</b>{!on && <span className="s">{g.note}</span>}</span>{g.now && !on && <span className="tag">확인해주세요</span>}<span className="ar" aria-hidden="true">{on ? '▲' : '▼'}</span></button>
          <div id={`gb-${g.id}`} className="sgb" hidden={!on}>{g.node}</div></div>) })}
    </>
  )
}
