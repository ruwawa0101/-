'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ago } from '@/lib/dates'
import { opens, PERKS, TIERS, type Perk } from '@/lib/grade'
import { Badge } from './Badge'
import { CharacterImage } from './CharacterImage'
import { useAdmin } from './useAdmin'

type Ask = { id: string; nickname: string; character_key: string; now: number; tier: number; url: string; followers: number; memo: string; reviews: number; at: string }
type Code = { code: string; days: number; max: number; off: boolean; used: number }
/** 운영자: 등급 심사, 체험권 코드, 기능 잠금 */
export function AdminGrades() {
  const { data, say, err, busy, run } = useAdmin<{ requests: Ask[]; codes: Code[]; perks: Omit<Perk, 'ok'>[] }>('admin_grades'), [no, setNo] = useState(''), [why, setWhy] = useState(''), [code, setCode] = useState(''), [days, setDays] = useState('14'), [max, setMax] = useState('100')
  if (!data) return err ? <p className="err" role="alert">{err}</p> : <p className="s">불러오는 중이에요…</p>
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      <section className="card"><h2>등급 심사</h2>{data.requests.length ? <ul className="revs">{data.requests.map(r => <li key={r.id}><span className="ava"><CharacterImage value={r.character_key} /></span><div><p><b>{r.nickname}</b> <span className="s">{ago(r.at)}</span></p><p>{TIERS[r.now]} → <b>{TIERS[r.tier]}</b> <Badge n={r.tier} /></p><p className="s">공개 후기 {r.reviews}개 · 적은 팔로워 {r.followers.toLocaleString('ko')}명</p>{r.memo && <p className="note" style={{ whiteSpace: 'pre-wrap' }}>{r.memo}</p>}
        <div className="row"><a className="btn" href={r.url} target="_blank" rel="noopener noreferrer">SNS 확인</a><button type="button" className="go" disabled={busy} onClick={() => run('answer_tier', { request: r.id, ok: true }, `${r.nickname}님을 ${TIERS[r.tier]}로 올렸어요.`)}>승인</button><button type="button" onClick={() => { setNo(no === r.id ? '' : r.id); setWhy('') }}>거절</button></div>
        {no === r.id && <form className="stack note" onSubmit={e => { e.preventDefault(); run('answer_tier', { request: r.id, ok: false, answer: why }, '거절하고 이유를 알렸어요.', () => setNo('')) }}><label>이유<input value={why} maxLength={200} required onChange={e => setWhy(e.target.value)} placeholder="예: 채널에서 팔로워 수를 확인할 수 없었어요" /></label><button className="go" disabled={busy}>이유 보내고 거절</button></form>}</div></li>)}</ul> : <p className="s">기다리는 신청이 없어요.</p>}</section>
      <p className="note">회원 한 명에게 체험권을 주거나 등급을 바꾸려면 <Link href="/admin?tab=members">회원</Link> 탭에서 이름을 찾아주세요.</p>
      <section className="card"><h2>체험권 코드</h2><form className="stack" onSubmit={e => { e.preventDefault(); run('save_code', { code, days: +days, max: +max }, '코드를 만들었어요.', () => setCode('')) }}><label>코드<input value={code} maxLength={16} required autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="예: OPEN14" /></label><div className="two"><label>체험 일수<input type="number" min={1} max={365} required value={days} onChange={e => setDays(e.target.value)} /></label><label>사용 인원<input type="number" min={1} max={100000} required value={max} onChange={e => setMax(e.target.value)} /></label></div><button className="go" disabled={busy}>코드 만들기</button></form>
        {data.codes.length > 0 && <ul className="list">{data.codes.map(c => <li key={c.code}><span className="x"><b>{c.code}</b> {c.off && <span className="tag">멈춤</span>}<br /><span className="s">{c.days}일 · {c.used}/{c.max}명 사용</span></span><button type="button" disabled={busy} onClick={() => run('switch_code', { code: c.code, off: !c.off }, c.off ? '다시 쓸 수 있어요.' : '코드를 멈췄어요. 이미 받은 체험권은 그대로예요.')}>{c.off ? '다시 켜기' : '멈추기'}</button></li>)}</ul>}</section>
      <section className="card"><h2>기능 잠그기</h2><p className="s">켜면 체험권이나 등급이 있는 회원만 써요. 끄면 모두 무료예요. 잠가도 이미 꾸며둔 테두리와 배경은 남아요.</p><ul className="list">{data.perks.map(p => <li key={p.key}><span className="x"><b>{PERKS[p.key][0]}</b><br /><span className="s">{p.locked ? `잠김 · ${opens(p)}` : '모두 무료'}</span></span><button type="button" className="onoff" role="switch" aria-checked={p.locked} aria-label={`${PERKS[p.key][0]} 잠그기`} disabled={busy} onClick={() => run('lock_perk', { perk: p.key, on_: !p.locked }, p.locked ? `${PERKS[p.key][0]}을(를) 모두에게 열었어요.` : `${PERKS[p.key][0]}을(를) 잠갔어요.`)}><i /></button></li>)}</ul></section>
    </>
  )
}
