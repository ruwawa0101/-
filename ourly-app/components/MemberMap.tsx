'use client'
import { useEffect, useMemo, useState } from 'react'
import { shade, SIDO, sidoOf } from '@/lib/recent'
import { createClient } from '@/lib/supabase/client'
import { KoreaMap } from './KoreaMap'

/** 다른 회원에게 보이는 지도. 동네마다 몇 곳인지만 안다. */
export function MemberMap({ who, name }: { who: string; name: string }) {
  const [list, setList] = useState<{ town: string; n: number }[] | null>(null), [sel, setSel] = useState('')
  useEffect(() => { createClient().rpc('member_map', { who }).then(({ data }) => setList((data ?? []) as { town: string; n: number }[])) }, [who])
  const sum = useMemo(() => { const m: Record<string, number> = {}; for (const { town, n } of list ?? []) { const s = sidoOf(town), t = town.split(' ')[1]; if (!s) continue; m[s] = (m[s] ?? 0) + n; if (t) m[`${s} ${t}`] = (m[`${s} ${t}`] ?? 0) + n } return m }, [list]), done = SIDO.filter(s => sum[s])
  if (!list) return <p className="s">불러오는 중이에요…</p>
  return <><section className="card"><h2>{name}의 지도</h2><p className="s">{done.length ? `${done.length}개 지역에 다녀왔어요.` : '아직 다녀온 곳이 없어요.'}</p></section><KoreaMap label={`다녀온 지역: ${done.join(', ') || '없음'}`} sel={sel} fill={r => shade(sum[r] ?? 0)} onPick={setSel} note={r => sum[r] ? ` ${sum[r]}` : ''} />{sel && <p style={{ textAlign: 'center' }}><b>{sel}</b> {sum[sel] ?? 0}곳</p>}</>
}
