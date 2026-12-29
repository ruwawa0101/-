'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { errorText } from '@/lib/errors'
import { signPhotos } from '@/lib/feed'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'
import { Badge } from './Badge'
import { FollowButton } from './FollowButton'

type One = { id: string; nickname: string; character_key: string; tier: number; followers: number; posts: number; following: boolean; follows_me: boolean; bio: string; avatar: string | null; frame: number; team: { name: string; bio: string; avatar: string | null; frame: number } | null }
/** 이름으로 회원 찾기. 비워두면 아직 팔로우하지 않은 회원을 추천한다. */
export function People() {
  const db = useMemo(() => createClient(), []), [q, setQ] = useState(''), [list, setList] = useState<One[] | null>(null), [urls, setUrls] = useState<Record<string, string>>({}), [err, setErr] = useState(''), turn = useRef(0), word = q.trim()
  useEffect(() => {
    const n = ++turn.current, t = setTimeout(async () => {
      const { data, error } = await db.rpc('find_members', { q: word })
      if (n !== turn.current) return
      if (error) { setErr(errorText(error)); setList(l => l ?? []); return }
      const l = data as One[], got = await signPhotos(db, l.flatMap(m => (m.team ?? m).avatar ?? []))
      if (n === turn.current) { setErr(''); setUrls(u => ({ ...u, ...got })); setList(l) }
    }, word ? 300 : 0)
    return () => clearTimeout(t)
  }, [db, word])
  return (
    <>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="이름으로 찾기" aria-label="회원 이름 검색" maxLength={20} />
      {err && <p className="err" role="alert">{err}</p>}
      <section className="card"><h2>{word ? '찾은 회원' : '이런 회원은 어때요?'}</h2>
        {!list ? <p className="s">불러오는 중이에요…</p> : list.length ? <ul className="list ppl">{list.map(m => { const v = m.team ?? m, name = m.team?.name ?? m.nickname; return <li key={m.id}><Link href={`/member?id=${m.id}`} aria-label={`${name} 프로필`}><Avatar value={m.character_key} face={{ url: urls[v.avatar ?? ''] ?? '', frame: v.frame }} /></Link><Link className="x" href={`/member?id=${m.id}`}><b>{name}</b> <Badge n={m.tier} /><br /><span className="s">{m.follows_me ? '나를 팔로우해요' : `팔로워 ${m.followers} · 글 ${m.posts}`}</span></Link><FollowButton who={m.id} first={m.following} back={m.follows_me} /></li> })}</ul>
          : <p className="s">{word ? '찾는 회원이 없어요. 공개한 글이나 후기가 있는 회원만 나와요.' : '추천할 회원이 아직 없어요. 공개 글이 올라오면 여기에 나와요.'}</p>}
        {!word && !!list?.length && <p className="s">최근에 글을 공개한 순서예요.</p>}</section>
    </>
  )
}
