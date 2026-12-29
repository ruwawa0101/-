'use client'
import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

export type Asked = { id: string; name: string; address: string; status: 'wait' | 'done' | 'no'; answer: string; place_id: string | null; created_at: string }
/** 운영자에게 보낸 장소 추가 요청. 마이에서만 보인다. */
export function MyRequests({ first }: { first: Asked[] }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState(first), [err, setErr] = useState(''), [busy, start] = useTransition()
  const cancel = (id: string) => start(async () => { const { error } = await db.rpc('cancel_place_request', { request: id }); if (error) setErr(errorText(error)); else { setErr(''); setList(l => l.filter(x => x.id !== id)) } })
  return (
    <section className="card"><h2>장소 추가 요청</h2>{err && <p className="err" role="alert">{err}</p>}
      {list.length ? <ul className="list">{list.map(m => <li key={m.id}><span className="x"><b>{m.name}</b> <span className="tag">{{ wait: '기다리는 중', done: '추가됨', no: '추가 못 함' }[m.status]}</span><br /><span className="s">{m.answer || `${m.address} · ${ago(m.created_at)}`}</span></span>
        {m.status === 'wait' ? <button type="button" disabled={busy} onClick={() => cancel(m.id)}>취소</button> : m.place_id && <Link className="btn" href={`/map?id=${m.place_id}`}>보기</Link>}</li>)}</ul> : <p className="s">보낸 요청이 없어요.</p>}</section>
  )
}
