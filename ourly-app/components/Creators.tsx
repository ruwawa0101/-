'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { signPhotos } from '@/lib/feed'
import { TIERS } from '@/lib/grade'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'
import { Badge } from './Badge'

type One = { id: string; nickname: string; character_key: string; tier: number; followers: number; avatar: string | null; frame: number; team: { name: string; avatar: string | null; frame: number } | null }
/** 추천 크리에이터. 활동과 심사로 받은 등급만 본다. */
export function Creators() {
  const [list, setList] = useState<One[]>([]), [urls, setUrls] = useState<Record<string, string>>({})
  useEffect(() => { const db = createClient(); db.rpc('creators').then(async ({ data }) => { const l = (data ?? []) as One[]; setUrls(await signPhotos(db, l.flatMap(m => (m.team ?? m).avatar ?? []))); setList(l) }) }, [])
  if (!list.length) return null
  return <section className="card" aria-label="추천 크리에이터"><h2>추천 크리에이터</h2><ul className="list">{list.map(m => { const v = m.team ?? m; return <li key={m.id}><Avatar value={m.character_key} face={{ url: urls[v.avatar ?? ''] ?? '', frame: v.frame }} /><span className="x"><b>{m.team?.name ?? m.nickname}</b> <Badge n={m.tier} /><br /><span className="s">{TIERS[m.tier]} · 팔로워 {m.followers}</span></span><Link className="btn" href={`/member?id=${m.id}`}>보기</Link></li> })}</ul><p className="s">활동과 심사로 골라요. 돈을 내도 이 자리에 오르지 않아요.</p></section>
}
