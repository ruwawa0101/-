'use client'
import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function Blocks({ first }: { first: { id: string; nickname: string }[] }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState(first)
  return <ul className="list">{list.map(p => <li key={p.id}><span className="x">{p.nickname}</span><button type="button" onClick={async () => { const { error } = await db.rpc('unblock', { who: p.id }); if (!error) setList(l => l.filter(x => x.id !== p.id)) }}>차단 풀기</button></li>)}{!list.length && <li className="s">차단한 회원이 없어요.</li>}</ul>
}
