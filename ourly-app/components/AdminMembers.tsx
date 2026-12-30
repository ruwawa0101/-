'use client'
import { useEffect, useState } from 'react'
import { korean } from '@/lib/dates'
import { endDay, TIERS } from '@/lib/grade'
import { Badge } from './Badge'
import { CharacterImage } from './CharacterImage'
import { SuspendForm } from './SuspendForm'
import { useAdmin } from './useAdmin'

type Member = { id: string; code: string | null; us_code: string | null; nickname: string; character_key: string; linked: boolean; admin: boolean; posts: number; reports: number; until: string | null; reason: string | null; tier: number; pass: string | null }
function GradeTools({ m, busy, run }: { m: Member; busy: boolean; run: (rpc: string, input: object, text: string) => void }) {
  const [days, setDays] = useState('30'), [tier, setTier] = useState(m.tier)
  return (
    <div className="stack gt" style={{ gap: 8 }}><div className="row"><select aria-label={`${m.nickname} 체험 일수`} style={{ width: 'auto' }} value={days} onChange={e => setDays(e.target.value)}>{['7', '14', '30', '90'].map(d => <option key={d} value={d}>{d}일</option>)}</select><button type="button" className="go" disabled={busy} onClick={() => run('give_pass', { who: m.id, days: +days }, `${m.nickname}님에게 체험권 ${days}일을 줬어요.`)}>{m.pass ? '체험 연장' : '체험권 주기'}</button>{m.pass && <button type="button" disabled={busy} onClick={() => run('give_pass', { who: m.id, days: 0 }, `${m.nickname}님의 체험을 끝냈어요.`)}>끝내기</button>}</div>
      <div className="row"><select aria-label={`${m.nickname} 등급`} style={{ width: 'auto' }} value={tier} onChange={e => setTier(+e.target.value)}>{TIERS.map((t, i) => <option key={t} value={i} disabled={i === 3 && m.tier < 2}>{t}</option>)}</select><button type="button" disabled={busy || tier === m.tier} onClick={() => run('set_tier', { who: m.id, tier }, `${m.nickname}님을 ${TIERS[tier]} 등급으로 바꿨어요.`)}>등급 바꾸기</button></div></div>
  )
}
/** 운영자: 이름으로 회원을 찾아 공개 활동을 정지하거나 푼다. */
export function AdminMembers({ first = '' }: { first?: string }) {
  const [text, setText] = useState(first), [q, setQ] = useState(first), { data, say, err, busy, run } = useAdmin<Member[]>('admin_members', JSON.stringify({ q })), [stop, setStop] = useState('')
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t) }, [text])
  return (
    <>
      <input type="search" value={text} maxLength={30} onChange={e => setText(e.target.value)} placeholder="이름이나 코드로 찾기" aria-label="회원 찾기" />
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {!data ? <p className="s">불러오는 중이에요…</p> : <section className="card"><h2>{q ? `찾은 회원 ${data.length}명` : `등급·체험권·정지 회원 ${data.length}명`}</h2>{data.length ? <ul className="revs">{data.map(m => <li key={m.id}><span className="ava"><CharacterImage value={m.character_key} /></span><div><p><b>{m.nickname}</b> <Badge n={m.tier} /> {m.admin && <span className="tag">운영자</span>} {m.until && <span className="tag">정지 중</span>}</p><p className="s">{m.linked ? '연결한 회원' : '혼자 쓰는 회원'} · 공개 글 {m.posts}개 · 신고된 것 {m.reports}개</p>
        <p className="s">{[m.code && `내 코드 ${m.code}`, m.us_code && `우리 코드 ${m.us_code}`].filter(Boolean).join(' · ')}</p>
        <p className="s">{TIERS[m.tier]} · {m.pass ? `체험 중, ${korean(endDay(m.pass))}까지` : '체험권 없음'}</p><GradeTools key={`${m.tier}${m.pass}`} m={m} busy={busy} run={run} />
        {m.until && <p className="s">{m.until.startsWith('9999') ? '풀어줄 때까지' : `${korean(m.until.slice(0, 10))}까지`} · {m.reason}</p>}
        {!m.admin && <div className="row">{m.until ? <button type="button" disabled={busy} onClick={() => run('suspend_member', { who: m.id, days: 0 }, `${m.nickname}님의 정지를 풀었어요.`)}>정지 풀기</button> : <button type="button" onClick={() => setStop(stop === m.id ? '' : m.id)}>정지하기</button>}</div>}
        {stop === m.id && <SuspendForm busy={busy} onClose={() => setStop('')} onSend={(days, reason) => run('suspend_member', { who: m.id, days, reason }, `${m.nickname}님을 정지했어요.`, () => setStop(''))} />}</div></li>)}</ul> : <p className="s">{q ? '찾는 회원이 없어요.' : '이름으로 회원을 찾아 체험권을 주거나 등급을 바꿀 수 있어요.'}</p>}</section>}
      <p className="s">비공개 글, 후기, 버킷리스트, 이메일은 이 화면에 나오지 않아요. 연결한 회원은 등급과 체험권을 둘이 함께 써요.</p>
    </>
  )
}
