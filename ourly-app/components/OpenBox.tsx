'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { Choose } from './Choose'

type V = 'all' | 'fans' | 'mutual' | 'none'
type Open = { mutual?: boolean; posts: V; map: V; partner: { posts: V; map: V } | null }
const WHO: [V, string][] = [['all', '모두에게'], ['fans', '팔로워에게만'], ['mutual', '맞팔로우한 회원만'], ['none', '우리만 보기']], RANK = { all: 0, fans: 1, mutual: 2, none: 3 }
/** 우리 프로필 공개 범위 */
export function OpenBox() {
  const db = useMemo(() => createClient(), []), [o, setO] = useState<Open | null>(null), [err, setErr] = useState(''), [busy, start] = useTransition()
  useEffect(() => { db.rpc('my_open').then(({ data }) => setO(data as Open | null)) }, [db])
  const set = (what: 'posts' | 'map', value: V) => { const old = o; setO({ ...o!, [what]: value }); start(async () => { const { error } = await db.rpc('set_open', { what, value }); if (error) { setO(old); setErr(errorText(error)) } else setErr('') }) }
  // 켜면 글과 지도를 함께 좁힌다. 이미 더 좁게 닫아둔 것은 넓히지 않는다. 끄면 글만 다시 연다.
  const lock = (on: boolean) => { const old = o!, next = on ? { ...old, posts: 'mutual' as V, map: RANK[old.map] < RANK.mutual ? 'mutual' as V : old.map } : { ...old, posts: 'all' as V }; setO(next); start(async () => {
    for (const what of ['map', 'posts'] as const) if (next[what] !== old[what]) { const { error } = await db.rpc('set_open', { what, value: next[what] }); if (error) { const { data } = await db.rpc('my_open'); setO((data as Open | null) ?? old); setErr(errorText(error)); return } }
    setErr('') }) }
  if (!o) return null
  const list = o.mutual ? WHO : WHO.filter(([v]) => v !== 'mutual')
  const part = (what: 'posts' | 'map', title: string, note: string) => { const p = o.partner?.[what], real = p && RANK[p] > RANK[o[what]] ? p : o[what]; return <div className="stack" style={{ gap: 8 }}><Choose show wide label={title} value={o[what]} disabled={busy} list={list} onPick={v => set(what, v)} /><p className="s">{note}{real !== o[what] && <><br /><b>상대방이 더 좁게 정해서 지금은 &lsquo;{WHO.find(([v]) => v === real)![1]}&rsquo;로 보여요.</b></>}</p></div> }
  return <section className="card" id="open"><h2>{o.partner ? '우리' : '내'} 프로필 공개 범위</h2>{err && <p className="err" role="alert">{err}</p>}{o.mutual && <div className="note stack" style={{ gap: 6 }}><label className="check"><input type="checkbox" checked={o.posts === 'mutual'} disabled={busy} onChange={e => lock(e.target.checked)} />비공개 계정</label><p className="s">{o.posts === 'mutual' ? '프로필만 보이고, 공개 글은 서로 팔로우한 회원만 볼 수 있어요. 끄면 다시 모두에게 보여요.' : '켜면 프로필만 보이고, 공개 글은 서로 팔로우한 회원만 볼 수 있어요.'} 따로 공개한 코스와 별점 후기, 커뮤니티 글은 그대로 보여요.</p></div>}{part('posts', '공개 글', '좁히면 모두 탭, 장소 후기, 장소 순위에서도 빠져요. ‘우리만’으로 올린 글은 여기서 넓혀도 보이지 않아요.')}{part('map', '다녀온 지도', '프로필에 동네별로 몇 곳 다녀왔는지만 보여요. 장소 이름과 날짜는 나오지 않아요.')}{o.partner && <p className="s">둘이 다르게 고르면 더 좁은 쪽으로 적용돼요.</p>}</section>
}
