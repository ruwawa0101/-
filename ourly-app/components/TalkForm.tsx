'use client'
import { useMemo, useState, useTransition } from 'react'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { TOPICS, type Topic } from '@/lib/talk'

const ASK: Record<Topic, string> = { gift: '예: 100일 선물 뭐가 좋을까요?', date: '예: 비 오는 날 뭐 하세요?', place: '예: 성수에서 조용한 카페 있을까요?', worry: '예: 연락 자주 하는 편인가요?', free: '예: 오늘 데이트 어땠나요?' }
export function TalkForm({ onSaved, onClose }: { onSaved: (id: string) => void; onClose: () => void }) {
  const db = useMemo(() => createClient(), []), [topic, setTopic] = useState<Topic>('gift'), [title, setTitle] = useState(''), [body, setBody] = useState(''), [poll, setPoll] = useState(false), [opts, setOpts] = useState(['', '']), [days, setDays] = useState<number | null>(3), [anon, setAnon] = useState(false), [err, setErr] = useState(''), [busy, start] = useTransition()
  const send = () => start(async () => {
    setErr('')
    const { data, error } = await db.rpc('save_talk', { topic, title, body, anon, options: poll ? opts : [], days: poll ? days : null })
    if (error) setErr(errorText(error)); else onSaved(data as string)
  })
  return (
    <form className="card" onSubmit={e => { e.preventDefault(); if (poll && opts.filter(o => o.trim()).length < 2) { setErr('투표할 항목을 2개 이상 적어주세요.'); return } send() }}>
      <h2>물어보기</h2>
      <div className="row" role="group" aria-label="주제">{(Object.keys(TOPICS) as Topic[]).map(k => <button key={k} type="button" aria-pressed={topic === k} onClick={() => setTopic(k)}>{TOPICS[k]}</button>)}</div>
      <label>제목<input required value={title} minLength={2} maxLength={60} onChange={e => setTitle(e.target.value)} placeholder={ASK[topic]} /></label>
      <label>내용 (선택)<textarea value={body} maxLength={1000} rows={4} onChange={e => setBody(e.target.value)} placeholder="상황을 조금 적어주면 더 좋은 답을 받을 수 있어요" /></label>
      <label className="check"><input type="checkbox" checked={poll} onChange={e => setPoll(e.target.checked)} />투표 넣기</label>
      {poll && <div className="stack note">
        {opts.map((o, i) => <div key={i} className="row" style={{ flexWrap: 'nowrap' }}><input value={o} maxLength={30} aria-label={`항목 ${i + 1}`} placeholder={['예: 커플링', '예: 향수', '예: 손편지'][i] ?? `항목 ${i + 1}`} onChange={e => setOpts(opts.map((x, n) => n === i ? e.target.value : x))} />{opts.length > 2 && <button type="button" style={{ flex: 'none' }} aria-label={`항목 ${i + 1} 빼기`} onClick={() => setOpts(opts.filter((_, n) => n !== i))}>빼기</button>}</div>)}
        {opts.length < 5 && <button type="button" onClick={() => setOpts([...opts, ''])}>+ 항목 추가</button>}
        <b>언제까지 받을까요?</b><div className="row" role="group" aria-label="투표 기간">{([[1, '하루'], [3, '3일'], [7, '일주일'], [null, '계속']] as const).map(([n, t]) => <button key={t} type="button" aria-pressed={days === n} onClick={() => setDays(n)}>{t}</button>)}</div>
        <p className="s">올린 뒤에는 항목을 바꿀 수 없어요.</p></div>}
      <label className="check"><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} />익명으로 올리기</label>
      <p className="s">{anon ? '이름과 캐릭터가 보이지 않아요. 연결된 상대방에게도 누가 썼는지 알려주지 않아요. 신고된 글만 운영자가 쓴 사람을 확인해요.' : '로그인한 모든 회원에게 내 이름으로 보여요.'} 연락처나 실명은 적지 마세요.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '올리기'}</button><button type="button" disabled={busy} onClick={onClose}>취소</button></div>
    </form>
  )
}
