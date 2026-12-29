'use client'
import { useMemo, useState, useTransition } from 'react'
import { korean, today as now } from '@/lib/dates'
import { left, type Goal } from '@/lib/bucket'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

/** 목표 날짜와 콕 찌르기. who는 아직 안 채운 상대방 이름(없으면 찌를 수 없다). */
export function BucketMore({ item, goal, done, who, onSaved }: { item: string; goal?: Goal; done: boolean; who: string | null; onSaved: () => void }) {
  const db = useMemo(() => createClient(), []), [day, setDay] = useState<string | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [poked, setPoked] = useState(false), [busy, start] = useTransition()
  const run = (name: string, args: object, text: string, then?: () => void) => start(async () => { const { error } = await db.rpc(name, args); if (error) { setSay(''); setErr(errorText(error)); return } setErr(''); setSay(text); then?.() })
  const save = (d: string | null) => run('set_goal', { item, day: d }, d ? '목표 날짜를 정했어요.' : '목표 날짜를 지웠어요.', () => { setDay(null); onSaved() })
  if (done && !goal) return null
  return (
    <div className="stack" style={{ gap: 10 }}>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {who && <button type="button" className="poke" disabled={busy || poked} onClick={() => run('nudge', { item }, `${who}님을 콕 찔렀어요!`, () => setPoked(true))}>👉 {poked ? '콕 찔렀어요' : `${who}님 콕 찌르기`}</button>}
      {day !== null ? <form className="stack" onSubmit={e => { e.preventDefault(); save(day) }}><label>언제까지 할까요?<input type="date" value={day} min={now()} max="2099-12-31" required onChange={e => setDay(e.target.value)} /></label><div className="row"><button className="go" disabled={busy || !day}>저장</button><button type="button" onClick={() => setDay(null)}>취소</button></div></form>
        : goal ? <div className="row sp"><p><span className="s">목표 날짜</span><br /><b>{korean(goal.day)}</b>{!done && <span className="tag" style={{ marginLeft: 8 }}>{left(goal, now())}</span>}</p><div className="row">{!done && <button type="button" onClick={() => { setSay(''); setDay(goal.day < now() ? '' : goal.day) }}>바꾸기</button>}<button type="button" disabled={busy} onClick={() => save(null)}>지우기</button></div></div>
        : <button type="button" onClick={() => { setSay(''); setDay('') }}>목표 날짜 정하기</button>}
    </div>
  )
}
