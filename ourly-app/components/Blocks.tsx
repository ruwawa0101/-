'use client'
import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function Blocks({ first, mutes = 0 }: { first: { id: string; nickname: string }[]; mutes?: number }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState(first), [n, setN] = useState(mutes)
  return <ul className="list">{list.map(p => <li key={p.id}><span className="x">{p.nickname}</span><button type="button" onClick={async () => { const { error } = await db.rpc('unblock', { who: p.id }); if (!error) setList(l => l.filter(x => x.id !== p.id)) }}>차단 풀기</button></li>)}{n > 0 && <li><span className="x">가린 익명 회원 {n}명</span><button type="button" onClick={async () => { const { error } = await db.rpc('clear_mutes'); if (!error) setN(0) }}>모두 풀기</button></li>}{!list.length && !n && <li className="s">차단한 회원이 없어요.</li>}</ul>
}
