'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { korean, today } from '@/lib/dates'
import { CharacterImage } from './CharacterImage'
import { Choose } from './Choose'
import { useAdmin } from './useAdmin'

type Person = { id: string; nickname: string; character_key: string; code: string | null; at: string; mate: string | null }
type People = { all: number; us: number; solo: number; found: number; today: number; list: Person[] }
type Couples = { all: number; found: number; list: { id: string; at: string; team: string; code: string | null; people: Omit<Person, 'at' | 'mate'>[] }[] }
const WHICH = [['all', '전체 회원'], ['couples', '커플 명단'], ['us', '연결한 회원'], ['solo', '혼자 쓰는 회원']] as const
export type Which = typeof WHICH[number][0]
const at = (t: string) => `${korean(today(new Date(t)))} ${new Date(t).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: 'numeric', minute: '2-digit' })}`
/** 운영자: 누가 언제 가입했고 누구와 연결했는지. 새로 온 순서로 보인다. */
export function AdminPeople({ first }: { first: Which }) {
  const [which, setWhich] = useState<Which>(first), [text, setText] = useState(''), [q, setQ] = useState(''), [size, setSize] = useState(50)
  useEffect(() => { const t = setTimeout(() => { setQ(text.trim()); setSize(50) }, 300); return () => clearTimeout(t) }, [text])
  return <>
    <Choose wide label="볼 명단" value={which} list={WHICH as readonly (readonly [Which, string])[]} onPick={v => { setWhich(v); setSize(50) }} />
    <input type="search" value={text} maxLength={30} onChange={e => setText(e.target.value)} placeholder="닉네임이나 코드로 찾기" aria-label="명단에서 찾기" />
    {which === 'couples' ? <CoupleList q={q} size={size} more={() => setSize(size + 100)} /> : <PeopleList key={which} which={which} q={q} size={size} more={() => setSize(size + 100)} />}
    <p className="s">닉네임, 가입한 때, 연결 여부만 보여요. 글, 메모, 사귄 날, 이메일은 나오지 않아요. 회원 정보이니 화면을 캡처해서 다른 곳에 올리지 마세요.</p>
  </>
}
type Part = { q: string; size: number; more: () => void }
const wait = (err: string) => err ? <p className="err" role="alert">{err}</p> : <p className="s">불러오는 중이에요…</p>
function PeopleList({ which, q, size, more }: Part & { which: Which }) {
  const { data, err } = useAdmin<People>('admin_people', JSON.stringify({ which, q, size }))
  if (!data) return wait(err)
  const now = today()
  return <section className="card"><h2>{q ? `찾은 회원 ${data.found}명` : `${WHICH.find(([k]) => k === which)![1]} ${data.found}명`}</h2>{!q && <p className="s">오늘 가입 {data.today}명 · 연결 {data.us}명 · 혼자 {data.solo}명</p>}
    {data.list.length ? <ul className="list">{data.list.map(p => <li key={p.id}><span className="ava"><CharacterImage value={p.character_key} /></span><span className="x"><b>{p.nickname}</b> {today(new Date(p.at)) === now && <span className="tag">오늘 가입</span>}<br /><span className="s">{at(p.at)} 가입<br />{p.mate ? `♥ ${p.mate}님과 연결` : '혼자 쓰는 중'}</span></span><Link className="link" href={`/admin?tab=members&q=${encodeURIComponent(p.code ?? p.nickname)}`} aria-label={`${p.nickname} 관리`}>관리</Link></li>)}</ul> : <p className="s">{q ? '찾는 회원이 없어요.' : '아직 없어요.'}</p>}
    {data.list.length < data.found && <button type="button" onClick={more}>더 보기</button>}</section>
}
function CoupleList({ q, size, more }: Part) {
  const { data, err } = useAdmin<Couples>('admin_couples', JSON.stringify({ q, size }))
  if (!data) return wait(err)
  return <section className="card"><h2>{q ? `찾은 커플 ${data.found}쌍` : `연결한 커플 ${data.all}쌍`}</h2>
    {data.list.length ? <ul className="list">{data.list.map(c => <li key={c.id}><span className="x"><b>{c.people.map(p => p.nickname).join(' ♥ ')}</b><br /><span className="s">{c.team && <>우리 이름 {c.team}<br /></>}{at(c.at)} 연결</span></span><Link className="link" href={`/admin?tab=members&q=${encodeURIComponent(c.code ?? c.people[0].nickname)}`} aria-label={`${c.people.map(p => p.nickname).join(', ')} 관리`}>관리</Link></li>)}</ul> : <p className="s">{q ? '찾는 커플이 없어요.' : '아직 연결한 커플이 없어요.'}</p>}
    {data.list.length < data.found && <button type="button" onClick={more}>더 보기</button>}</section>
}
