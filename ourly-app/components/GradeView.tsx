'use client'
import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { endDay, NEED, opens, PERKS, TIER_HOW, TIERS, type Grade } from '@/lib/grade'
import { createClient } from '@/lib/supabase/client'
import { Badge } from './Badge'

export type Reach = { posts: number; likes: number; saves: number; comments: number; followers: number; new_followers: number; top: { id: string; title: string; day: string; likes: number; saves: number; comments: number }[]; courses: { id: string; title: string; likes: number; copies: number }[] }
/** 마이: 지금 등급, 신청, 체험권, 내 글 통계 */
export function GradeView({ g, reach, linked }: { g: Grade; reach: Reach | null; linked: boolean }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), next = g.tier < 2 ? g.tier + 1 : 0, [open, setOpen] = useState(false), [tier, setTier] = useState(next || 1), [url, setUrl] = useState(g.links[0] ?? ''), [fans, setFans] = useState(''), [memo, setMemo] = useState(''), [code, setCode] = useState('')
  const [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition(), wait = g.request?.status === 'wait' ? g.request : null, goal = next === 1 ? NEED.reviews1 : NEED.reviews2
  const run = (name: string, args: object, text: (d: unknown) => string, then?: () => void) => start(async () => { const { data, error } = await db.rpc(name, args); if (error) { setErr(errorText(error)); return } setErr(''); setSay(text(data)); then?.(); router.refresh() })
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      <section className="card"><p className="s">{linked ? '우리' : '내'} 등급</p><h2 style={{ fontSize: 26 }}>{TIERS[g.tier]} <Badge n={g.tier} size={28} /></h2>
        {next > 0 ? <><p>공개 후기 {g.reviews}개 · 다음은 <b>{TIERS[next]}</b>예요.</p><span className="bar"><i style={{ width: `${Math.min(100, g.reviews / goal * 100)}%` }} /></span><p className="s">조건: {TIER_HOW[next]}</p></> : <p className="s">{g.tier === 2 ? '파트너는 신청을 받지 않고 운영팀이 먼저 연락해요.' : '가장 높은 등급이에요. 함께해주셔서 고마워요!'}</p>}
        {wait ? <><p className="note">{TIERS[wait.tier]} 심사 중이에요. 결과는 알림으로 알려드려요.</p>{wait.mine && <button type="button" disabled={busy} onClick={() => run('cancel_tier', {}, () => '신청을 취소했어요.')}>신청 취소</button>}</> : <>
          {g.request?.status === 'no' && <p className="note">지난 신청은 통과하지 못했어요. 이유: {g.request.answer}</p>}
          {next > 0 && !open && (g.can_apply ? <button type="button" className="go" onClick={() => { setOpen(true); setSay('') }}>등급 신청하기</button> : <p className="s">등급 신청은 대표자만 할 수 있어요.</p>)}
          {open && <form className="stack" onSubmit={e => { e.preventDefault(); const link = url.trim(); run('apply_tier', { tier, url: /^https?:/.test(link) ? link.replace(/^http:/, 'https:') : `https://${link}`, followers: +fans.replace(/\D/g, '') || 0, memo }, () => '신청했어요. 운영팀이 확인하고 알림으로 알려드릴게요.', () => setOpen(false)) }}>
            <label>신청할 등급<select value={tier} onChange={e => setTier(+e.target.value)}>{[1, 2].filter(n => n > g.tier).map(n => <option key={n} value={n}>{TIERS[n]}</option>)}</select></label><p className="s">조건: {TIER_HOW[tier]}</p>
            <label>인스타그램이나 유튜브 주소<input value={url} required maxLength={200} inputMode="url" autoCapitalize="none" spellCheck={false} onChange={e => setUrl(e.target.value)} placeholder="https://www.instagram.com/아이디" /></label>
            <label>팔로워 수{tier === 1 && ' (선택)'}<input value={fans} inputMode="numeric" maxLength={12} onChange={e => setFans(e.target.value)} placeholder="예: 1200" /></label><label>하고 싶은 말 (선택)<textarea rows={3} maxLength={300} value={memo} onChange={e => setMemo(e.target.value)} /></label>
            <p className="s">적은 내용은 운영팀이 심사할 때만 봐요. 채널 주인이 맞는지 따로 확인할 수 있어요.</p><div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '신청하기'}</button><button type="button" onClick={() => setOpen(false)}>취소</button></div></form>}</>}</section>
      <section className="card"><h2>체험권</h2>{g.until ? <p><b>체험 중</b> · {korean(endDay(g.until))}까지 쓸 수 있어요.</p> : <p className="s">받은 코드가 있으면 넣어주세요. 정한 기간 동안 잠긴 기능이 열려요.</p>}
        <form className="row" style={{ flexWrap: 'nowrap', alignItems: 'end' }} onSubmit={e => { e.preventDefault(); if (code.trim()) run('redeem_code', { code }, d => `체험권 ${d}일을 받았어요!`, () => setCode('')) }}><label style={{ flex: 1, minWidth: 0 }}>체험권 코드<input value={code} maxLength={20} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={e => setCode(e.target.value)} /></label><button className="go" disabled={busy || !code.trim()}>사용하기</button></form>
        <p className="s">{linked && '한 명이 받으면 둘 다 쓸 수 있어요. '}기간이 끝나면 저절로 닫히고, 돈이 나가지 않아요.</p></section>
      {reach && <section className="card"><h2>내 글 통계</h2><div className="counts" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>{[[reach.likes, '좋아요'], [reach.saves, '저장'], [reach.comments, '댓글'], [reach.followers, '팔로워']].map(([n, t]) => <span key={t}><b>{n}</b>{t}</span>)}</div><p className="s">공개 글 {reach.posts}개 기준이에요. 최근 30일에 팔로워가 {reach.new_followers}명 늘었어요.{linked && ' 우리 둘이 누른 것은 빼고 세요.'}</p>
        {reach.top.length > 0 && <><b>반응이 좋은 글</b><ul className="list">{reach.top.map(p => <li key={p.id}><span className="x"><Link href={`/feed?id=${p.id}`}>{p.title}</Link><br /><span className="s">{korean(p.day)} · 좋아요 {p.likes} · 저장 {p.saves} · 댓글 {p.comments}</span></span></li>)}</ul></>}
        {reach.courses.length > 0 && <><b>공개한 코스</b><ul className="list">{reach.courses.map(c => <li key={c.id}><span className="x"><Link href={`/courses?id=${c.id}`}>{c.title}</Link><br /><span className="s">좋아요 {c.likes} · 담아 간 회원 {c.copies}명</span></span></li>)}</ul></>}</section>}
      <section className="card"><h2>기능</h2><ul className="list">{g.perks.map(p => <li key={p.key}><span className="x"><b>{PERKS[p.key][0]}</b><br /><span className="s">{PERKS[p.key][1]}{!p.ok && <><br />{opens(p)}이면 열려요</>}</span></span><span className="tag">{p.ok ? p.locked ? '열림' : '모두 무료' : '잠김'}</span></li>)}</ul></section>
      <section className="card"><h2>등급 기준</h2><ul className="list">{TIERS.map((n, i) => <li key={n}><span className="x"><b>{n}</b> <Badge n={i} />{i === g.tier && <> <span className="tag">지금</span></>}<br /><span className="s">{TIER_HOW[i]}</span></span></li>)}</ul><p className="s">등급, 배지, 추천 자리, 점령 점수는 활동과 심사로만 정해요. 체험권이나 결제로 바뀌지 않아요.</p></section>
    </>
  )
}
