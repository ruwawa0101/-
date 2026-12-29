'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

type V = 'all' | 'fans' | 'none'
type Open = { posts: V; map: V; partner: { posts: V; map: V } | null }
const WHO: [V, string][] = [['all', '모두에게'], ['fans', '팔로워에게만'], ['none', '비공개']], RANK = { all: 0, fans: 1, none: 2 }
/** 우리 프로필 공개 범위 */
export function OpenBox() {
  const db = useMemo(() => createClient(), []), [o, setO] = useState<Open | null>(null), [err, setErr] = useState(''), [busy, start] = useTransition()
  useEffect(() => { db.rpc('my_open').then(({ data }) => setO(data as Open | null)) }, [db])
  const set = (what: 'posts' | 'map', value: V) => { const old = o; setO({ ...o!, [what]: value }); start(async () => { const { error } = await db.rpc('set_open', { what, value }); if (error) { setO(old); setErr(errorText(error)) } else setErr('') }) }
  if (!o) return null
  const part = (what: 'posts' | 'map', title: string, note: string) => { const p = o.partner?.[what], real = p && RANK[p] > RANK[o[what]] ? p : o[what]; return <div className="stack" style={{ gap: 8 }}><b>{title}</b><div className="row" role="group" aria-label={title}>{WHO.map(([v, n]) => <button key={v} type="button" aria-pressed={o[what] === v} disabled={busy} onClick={() => set(what, v)}>{n}</button>)}</div><p className="s">{note}{real !== o[what] && <><br /><b>상대방이 더 좁게 정해서 지금은 &lsquo;{WHO.find(([v]) => v === real)![1]}&rsquo;로 보여요.</b></>}</p></div> }
  return <section className="card" id="open"><h2>{o.partner ? '우리' : '내'} 프로필 공개 범위</h2>{err && <p className="err" role="alert">{err}</p>}{part('posts', '공개 글', '좁히면 모두 탭, 장소 후기, 장소 순위에서도 빠져요. ‘우리만’으로 올린 글은 여기서 넓혀도 보이지 않아요.')}{part('map', '다녀온 지도', '프로필에 동네별로 몇 곳 다녀왔는지만 보여요. 장소 이름과 날짜는 나오지 않아요.')}{o.partner && <p className="s">둘이 다르게 고르면 더 좁은 쪽으로 적용돼요.</p>}</section>
}
