'use client'
import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { todoFill, type Category, type Goal, type Todo } from '@/lib/bucket'
import type { Profile } from '@/lib/couple'
import { korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import type { Us } from './BucketCard'
import { BucketMore } from './BucketMore'
import { CategoryPick } from './CategoryPick'
import { CharacterImage } from './CharacterImage'
import { Heart } from './Heart'

type Props = { goal?: Goal; todo: Todo; cats: Category[]; us: Us; today: string; onSaved: () => void; onGone: (text: string) => void }
/** 장소가 없는 버킷 하나. 연결 중이면 둘 다 '했어요'를 눌러야 채워진다. */
export function TodoCard({ goal, todo: t, cats, us: { me, partner }, today, onSaved, onGone }: Props) {
  const db = useMemo(() => createClient(), []), linked = !!partner, state = todoFill(t, linked), both = linked && !t.personal
  const [day, setDay] = useState<string | null>(null), [title, setTitle] = useState<string | null>(null), [asking, ask] = useState(false), [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const run = (name: string, args: object, text: string) => start(async () => {
    const { error } = await db.rpc(name, args)
    if (error) { setErr(errorText(error)); return }
    setErr(''); setOk(text); setDay(null); setTitle(null); onSaved()
  })
  const mine = t.checks.find(c => c.mine), other = t.checks.find(c => !c.mine), check = (d: string | null, text: string) => run('check_todo', { todo: t.id, day: d }, text)
  const row = (who: Profile, isMe: boolean, d?: string) => <li key={who.id}><span className={`face ${d ? '' : 'off'}`}><CharacterImage value={who.character_key} /></span><div><b>{who.nickname}</b>{d ? <span className="s">{korean(d)}에 했어요</span> : <span className="s">아직이에요</span>}
    {isMe && (day !== null ? <form className="stack" onSubmit={e => { e.preventDefault(); check(day, '날짜를 바꿨어요.') }}><label>한 날<input type="date" value={day} min="2000-01-01" max={today} required onChange={e => setDay(e.target.value)} /></label><div className="row"><button className="go" disabled={busy || !day}>저장</button><button type="button" onClick={() => setDay(null)}>취소</button></div></form>
      : d ? <div className="row"><button type="button" onClick={() => { setOk(''); setDay(d) }}>날짜 바꾸기</button><button type="button" disabled={busy} onClick={() => check(null, '표시를 뺐어요.')}>표시 빼기</button></div>
      : <button type="button" className="go" disabled={busy} onClick={() => check(today, both && !other ? `했어요! ${partner!.nickname}님도 누르면 채워져요.` : '버킷 완성!')}>했어요</button>)}</div></li>
  const hint = state === 2 ? (both ? '둘 다 해서 채웠어요!' : '해낸 일이에요') : state === 1 ? `${partner?.nickname}님을 기다리고 있어요` : state === 3 ? '나도 누르면 채워져요' : both ? "둘 다 '했어요'를 누르면 채워져요" : "하고 나서 '했어요'를 누르면 채워져요"
  return (
    <section className="card" aria-label="할 일">
      <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'start' }}><Heart state={state} size={56} /><div style={{ flex: 1 }}><h2>{t.title}</h2><p className="s">{hint}</p></div></div>
      {ok && <p role="status"><b>{ok}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {state === 2 && <Link className="btn go" href={`/feed?new=1&todo=${t.id}`}>사진으로 남기기</Link>}
      <ul className="notes">{row(me, true, mine?.day)}{both && row(partner!, false, other?.day)}</ul>
      <BucketMore item={t.id} goal={goal} done={state === 2} who={both && !other ? partner!.nickname : null} onSaved={onSaved} />
      <CategoryPick cats={cats} value={cats.filter(c => c.todos.includes(t.id)).map(c => c.id)} linked={linked} busy={busy} onPick={(id, n) => run('set_bucket_category', { category: id, todo: t.id }, id ? `'${n}'에 담았어요.` : '카테고리에서 뺐어요.')} />
      <p className="s">{both ? '우리 둘만' : '나만'} 볼 수 있어요.</p>
      {title !== null ? <form className="stack" onSubmit={e => { e.preventDefault(); run('save_todo', { title, todo: t.id }, '이름을 바꿨어요.') }}><label>이름<input value={title} maxLength={40} required onChange={e => setTitle(e.target.value)} /></label><div className="row"><button className="go" disabled={busy || !title.trim()}>저장</button><button type="button" onClick={() => setTitle(null)}>취소</button></div></form>
        : asking ? <div className="stack note"><p>{both ? '우리' : '내'} 버킷리스트에서 삭제할까요? {both && '둘이 누른 표시도 함께 지워지고 '}되돌릴 수 없어요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => start(async () => { const { error } = await db.rpc('delete_todo', { todo: t.id }); if (error) setErr(errorText(error)); else onGone('버킷리스트에서 삭제했어요.') })}>삭제하기</button><button type="button" onClick={() => ask(false)}>취소</button></div></div>
        : <div className="row">{t.personal && linked && <button type="button" className="go" disabled={busy} onClick={() => run('share_todo', { todo: t.id }, '이제 둘이 함께 볼 수 있어요.')}>둘이 보기로 바꾸기</button>}<button type="button" onClick={() => { setOk(''); setTitle(t.title) }}>이름 고치기</button><button type="button" onClick={() => { setOk(''); ask(true) }}>버킷에서 삭제</button></div>}
    </section>
  )
}
