'use client'
import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { addDays, korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { homeOk } from '@/lib/home'
import { DAYS, type Plan, type Share } from '@/lib/plan'
import { Fold } from './Fold'
import { createClient } from '@/lib/supabase/client'

/** 그날 다닌 곳을 코스로 묶어 며칠 뒤에 저절로 공개한다. 달력에서 날짜를 고르면 일정 아래에 나온다. */
export function DayShare({ day, today, plans, share, linked, rep }: { day: string; today: string; plans: Plan[]; share?: Share; linked: boolean; rep: boolean }) {
  const router = useRouter(), [title, setTitle] = useState(share?.title ?? '우리의 데이트 코스'), [after, setAfter] = useState<number | null>(share?.state === 'wait' ? share.after : null), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const spots = [...new Map(plans.flatMap(p => p.place ? [[p.place.id, p.place] as const] : [])).values()], open = spots.filter(s => s.open), shut = spots.filter(s => !s.open), us = linked ? '우리만' : '나만', can = DAYS.filter(([n]) => addDays(day, n) > today)
  if (share?.state === 'done') return <section className="card"><h2>이날 코스 공개</h2>{share.course ? <><p>&lsquo;{share.title}&rsquo; 코스를 만들었어요. 공개 상태는 코스 화면에서 볼 수 있어요.</p><Link className="btn" href={`/courses?id=${share.course}`}>코스 보기</Link><p className="s">공개를 멈추는 것도 거기에서 할 수 있어요.</p></> : <p className="s">만든 코스를 지웠어요.</p>}</section>
  if (!can.length && share?.state !== 'short') return null
  const save = (n: number | null) => start(async () => {
    setErr(''); setSay('')
    if (n !== null && !homeOk(open)) return
    const { error } = await createClient().rpc('set_share', { day, days: n, title })
    if (error) setErr(errorText(error)); else { setAfter(n); setSay(n === null ? '공개하지 않아요.' : `${korean(addDays(day, n))} 오전 10시에 저절로 공개돼요.`); router.refresh() }
  })
  const changed = after !== null && title.trim() !== share?.title
  return (
    <Fold id="cal-share" title="이날 코스 공개" first note={after === null ? us : `${korean(addDays(day, after))} 공개`}>
      <p className="s">이날 다닌 곳을 코스로 묶어서, 며칠 뒤에 저절로 공개해요. 그 전에는 {us} 봐요.</p>
      {share?.state === 'short' && <p className="note">공개할 수 있는 장소가 2곳이 안 돼서 공개하지 않았어요.</p>}
      <label>코스 이름<input value={title} maxLength={40} onChange={e => setTitle(e.target.value)} /></label>
      <div className="row" role="group" aria-label="코스 공개 시점"><button type="button" aria-pressed={after === null} disabled={busy} onClick={() => save(null)}>{us}</button>{can.map(([n, t]) => <button key={n} type="button" aria-pressed={after === n} disabled={busy} onClick={() => save(n)}>{t} 공개</button>)}</div>
      {changed && <button type="button" className="go" disabled={busy || !title.trim()} onClick={() => save(after)}>이름 저장</button>}
      {say && <p role="status"><b>{say}</b></p>}{!say && after !== null && <p role="status"><b>{korean(addDays(day, after))} 오전 10시에 공개될 예정이에요.</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {after !== null && <><p className="s">장소와 순서만 보여요. 날짜, 시간, 메모, 일정 이름은 보이지 않아요. 하루 전에 알려드리고, 그 전에는 언제든 취소할 수 있어요.{linked && !rep && ' 공개하는 날 대표자에게 승인을 물어봐요.'}</p>
        {open.length < 2 && <p className="note">공개할 수 있는 장소가 2곳 이상 있어야 해요. 지금은 {open.length}곳이에요.</p>}
        {shut.length > 0 && <p className="s">{us} 보는 장소는 빠져요: {shut.map((s, i) => <span key={s.id}>{i > 0 && ', '}<Link href={`/map?id=${s.id}`}>{s.name}</Link></span>)}. 다녀온 뒤 장소 화면에서 공개하면 함께 들어가요.</p>}</>}
    </Fold>
  )
}
