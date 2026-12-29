'use client'
import { useState } from 'react'
import { MAX_CATEGORIES, type Category } from '@/lib/bucket'
import { CategoryForm } from './CategoryForm'

type Props = { cats: Category[]; value: string[]; linked: boolean; busy?: boolean; onPick: (id: string | null, name: string) => void }
/** 카테고리 고르기. 고르고 나면 고른 것만 보이고, 바꾸기를 눌러야 나머지가 나온다. */
export function CategoryPick({ cats, value, linked, busy, onPick }: Props) {
  const [open, setOpen] = useState(false), [making, setMaking] = useState(false), [made, setMade] = useState<{ id: string; name: string } | null>(null)
  const all = made && !cats.some(c => c.id === made.id) ? [...cats, { ...made, personal: false }] : cats, on = all.filter(c => value.includes(c.id))
  const pick = (id: string | null, name: string) => { setOpen(false); setMaking(false); onPick(id, name) }
  if (making) return <CategoryForm linked={linked} onCancel={() => setMaking(false)} onDone={(_, id, name) => { setMade({ id, name }); pick(id, name) }} />
  return (
    <div className="stack" role="group" aria-label="카테고리"><b>카테고리</b>
      {on.length && !open ? <div className="row"><span className="picked">{on.map(c => c.name).join(', ')}</span><button type="button" className="link" disabled={busy} onClick={() => setOpen(true)}>바꾸기</button></div>
        : <div className="row">{all.map(c => <button key={c.id} type="button" aria-pressed={value.includes(c.id)} disabled={busy} onClick={() => value.length === 1 && value[0] === c.id ? setOpen(false) : pick(c.id, c.name)}>{c.name}{c.personal && linked && ' · 나만'}</button>)}
          {all.length < MAX_CATEGORIES && <button type="button" onClick={() => setMaking(true)}>+ 새 카테고리</button>}{on.length > 0 && <button type="button" disabled={busy} onClick={() => pick(null, '')}>없음</button>}</div>}
    </div>
  )
}
