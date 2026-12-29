'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { errorText } from '@/lib/errors'
import { NO_FACTS, PRICES, tags, type Facts } from '@/lib/facts'
import { createClient } from '@/lib/supabase/client'

/** 장소 특징을 보여주고, 다녀온 사람이 알려줄 수 있다. */
export function FactBox({ place, all, onSaved }: { place: string; all?: Facts; onSaved: () => void }) {
  const db = useMemo(() => createClient(), []), [mine, setMine] = useState<Facts | null>(null), [open, setOpen] = useState(false), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition(), list = tags(all)
  useEffect(() => { if (open && !mine) db.rpc('my_facts', { place }).then(({ data }) => setMine((data as Facts | null) ?? NO_FACTS)) }, [db, open, mine, place])
  const set = (x: Partial<Facts>) => setMine(m => ({ ...(m ?? NO_FACTS), ...x }))
  const pick = <K extends 'room' | 'price' | 'park' | 'pet'>(name: string, k: K, opts: [Facts[K], string][]) => <div className="stack" style={{ gap: 6 }}><b>{name}</b><div className="row" role="group" aria-label={name}>{opts.map(([v, t]) => <button key={t} type="button" aria-pressed={mine?.[k] === v} onClick={() => set({ [k]: mine?.[k] === v ? null : v } as Partial<Facts>)}>{t}</button>)}</div></div>
  const save = () => start(async () => { const { error } = await db.rpc('set_facts', { place, room: mine!.room, price: mine!.price, park: mine!.park, pet: mine!.pet }); if (error) { setErr(errorText(error)); return } setErr(''); setOpen(false); setSay('알려줘서 고마워요!'); onSaved() })
  return (
    <div className="stack" style={{ gap: 8 }}>
      {list.length > 0 && <div className="row" aria-label="장소 특징">{list.map(t => <span key={t} className="tag">{t}</span>)}{(all?.n ?? 0) > 1 && <span className="s">{all!.n}명이 알려줬어요</span>}</div>}
      {say && <p className="s" role="status">{say}</p>}
      {open ? !mine ? <p className="s">불러오는 중이에요…</p> : <div className="stack note2">{pick('어디예요?', 'room', [['in', '실내'], ['out', '야외']])}{pick('둘이 가면 얼마쯤?', 'price', ([1, 2, 3, 4] as const).map(n => [n, PRICES[n]]))}{pick('주차', 'park', [[true, '돼요'], [false, '안 돼요']])}{pick('반려견', 'pet', [[true, '돼요'], [false, '안 돼요']])}{err && <p className="err" role="alert">{err}</p>}<div className="row"><button type="button" className="go" disabled={busy} onClick={save}>{busy ? '잠시만요…' : '저장'}</button><button type="button" onClick={() => { setOpen(false); setMine(null) }}>취소</button></div><p className="s">아는 것만 골라도 돼요. 가장 많이 고른 것이 보여요.</p></div>
        : <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => { setSay(''); setOpen(true) }}>{list.length ? '특징 고치기' : '실내·가격·주차 알려주기'}</button>}
    </div>
  )
}
