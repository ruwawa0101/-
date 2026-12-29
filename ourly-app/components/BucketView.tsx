'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { eachSum, itemSum, left, search, toItems, type BucketRow, type Category, type Goal, type Item, type Todo } from '@/lib/bucket'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'
import { BucketAdd } from './BucketAdd'
import { BucketCard, type Us } from './BucketCard'
import { CategoryTidy } from './CategoryTidy'
import { Heart } from './Heart'
import { useKinds } from './Kinds'
import { TodoCard } from './TodoCard'

const TABS = [['all', '전체'], ['place', '장소'], ['todo', '할 일'], ['add', '+ 추가']] as const
export type BucketTab = typeof TABS[number][0]
const SHOW = [['', '모두 보기'], ['mine', '내가 채울 것'], ['other', '상대방이 채울 것'], ['turn', '내 차례'], ['open', '채우는 중'], ['date', '날짜 정한 것'], ['done', '완성']] as const
const KEY = 'ourly-bucket-fold', NONE = 'none'
export function BucketView({ rows, todos, cats, goals, us, today, first, open: opened }: { goals: Goal[]; rows: BucketRow[]; todos: Todo[]; cats: Category[]; us: Us; today: string; first: BucketTab; open: string }) {
  const { of } = useKinds(), db = useMemo(() => createClient(), []), router = useRouter(), linked = !!us.partner, again = () => router.refresh()
  const [tab, setTab] = useState<BucketTab>(first), [sel, setSel] = useState(opened), [tidy, setTidy] = useState(false), [q, setQ] = useState(''), [show, setShow] = useState(''), [all, setAll] = useState(false)
  const [fold, setFold] = useState<string[]>([]), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  // 접어둔 카테고리는 이 휴대폰에 기억한다.
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); if (Array.isArray(v)) setFold(v) } catch { /* 기억하지 못해도 쓸 수 있다 */ } }, [])
  const keep = (v: string[]) => { setFold(v); try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* 위와 같다 */ } }
  const items = toItems(rows, todos, cats, linked, today, k => of(k).label), sum = itemSum(items), each = eachSum(items), now = items.find(i => i.id === sel), goal = (id: string) => goals.find(g => g.id === id)
  const open = (id: string) => { setSel(id); setSay(''); setErr(''); scrollTo(0, 0) }
  const back = (text = '') => { const id = sel; if (opened) router.replace('/bucket', { scroll: false }); setSel(''); setSay(text); if (text) again(); requestAnimationFrame(() => document.getElementById(`b-${id}`)?.scrollIntoView({ block: 'center' })) }
  if (now) return <>
    <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => back()}>‹ 목록으로</button>
    {now.row ? <BucketCard key={sel} goal={goal(sel) ?? null} place={sel} title={now.spot ? `${now.name} (${now.spot})` : now.name} name={now.row.title} us={us} today={today} onSaved={again} onGone={back} />
      : <TodoCard key={sel} goal={goal(sel)} todo={now.todo!} cats={cats} us={us} today={today} onSaved={again} onGone={back} />}
  </>
  if (tidy) return <CategoryTidy cats={cats} items={items} linked={linked} onSaved={again} onClose={() => setTidy(false)} />

  const hid = cats.filter(c => c.hidden).map(c => c.id), finding = !!q.trim() || !!show, seen = (i: Item) => all || finding || !i.cats.length || i.cats.some(c => !hid.includes(c))
  const base = items.filter(i => tab === 'all' || (tab === 'todo' ? !!i.todo : !!i.row)), rank = [2, 1, 3, 0]
  const list = search(base, q).filter(i => seen(i) && (!show || (show === 'mine' ? i.state === 0 || i.state === 3 : show === 'other' ? !i.todo?.personal && i.state < 2 : show === 'turn' ? i.state === 3 : show === 'date' ? !!goal(i.id) : show === 'done' ? i.state === 2 : i.state < 2))).map((i, n) => ({ i, n })).sort((a, b) => (show === 'date' ? goal(a.i.id)!.day.localeCompare(goal(b.i.id)!.day) : 0) || rank[a.i.state] - rank[b.i.state] || a.n - b.n).map(x => x.i)
  const groups = [...cats.filter(c => all || finding || !c.hidden).map(c => ({ id: c.id, name: c.name + (c.personal && linked ? ' · 나만' : ''), has: (i: Item) => i.cats.includes(c.id) })), { id: NONE, name: '카테고리 없음', has: (i: Item) => !i.cats.length }]
    .map(g => ({ ...g, list: list.filter(g.has), sum: itemSum(base.filter(g.has)) })).filter(g => g.list.length || (!finding && g.id !== NONE))
  const shut = groups.length > 0 && groups.every(g => fold.includes(g.id))
  const word = (i: Item) => i.state === 2 ? '완성' : i.state === 3 ? '내 차례' : i.state === 1 ? '상대방 차례' : i.row?.notes.length ? '나만 보기' : i.row?.place.visited_on ? '후기 남기기' : ''
  const check = (i: Item) => start(async () => {
    const { error } = await db.rpc('check_todo', { todo: i.id, day: today })
    if (error) { setErr(errorText(error)); return }
    setErr(''); setSay(linked && !i.todo!.personal && i.state === 0 ? `'${i.name}' 했어요! ${us.partner!.nickname}님도 누르면 채워져요.` : `'${i.name}' 완성!`); again()
  })
  const line = (i: Item) => <li key={i.id} id={`b-${i.id}`}>
    {i.todo && !i.todo.checks.some(c => c.mine) ? <button type="button" className="tick" aria-label={`${i.name} 했어요`} disabled={busy} onClick={() => check(i)}><Heart state={i.state} size={40} /></button> : <span className="tick"><Heart state={i.state} size={40} /></span>}
    <button type="button" className="x nm" onClick={() => open(i.id)}><b>{i.name}{i.spot && <i> ({i.spot})</i>}</b><span className="s">{i.kind}{i.todo?.personal && linked && ' · 나만'}{goal(i.id) && i.state !== 2 && <> · <em className="lf">{left(goal(i.id)!, today)}</em></>}</span></button><span className={`st ${i.state === 3 ? 'on' : ''}`}>{word(i)}</span></li>
  return (
    <>
      <div className="tabs" role="group" aria-label="버킷리스트">{TABS.map(([k, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); setSay(''); setErr('') }}>{n}</button>)}</div>
      {tab === 'add' ? <BucketAdd items={items} cats={cats} linked={linked} onSaved={again} /> : <>
        <section className="card sum"><Heart state={sum.all && sum.done === sum.all ? 2 : sum.done ? 1 : 0} size={54} /><div><h2>{sum.all ? `${sum.all}개 중 ${sum.done}개 채웠어요` : '첫 버킷을 담아보세요'}</h2><span className="bar"><i style={{ width: `${sum.all ? sum.done / sum.all * 100 : 0}%` }} /></span></div>
          {us.partner && each.all > 0 && <div className="each">{([['mine', '나', each.mine, us.me], ['other', us.partner.nickname, each.other, us.partner]] as const).map(([k, name, n, who]) => { const left = each.all - n; return <button key={k} type="button" aria-pressed={show === k} aria-label={`${name} ${each.all}개 중 ${n}개 채움, ${left}개 남음. 누르면 남은 것만 보기`} onClick={() => setShow(show === k ? '' : k)}><Avatar value={who.character_key} /><span><b>{name} <em>{n}</em>/{each.all}개</b><span className="bar"><i style={{ width: `${n / each.all * 100}%` }} /></span></span><small>{left ? `${left}개 남음` : '다 채움!'}</small></button> })}
            <p className="s">이름을 누르면 남은 것만 보여요.{each.solo > 0 && ` 나만 보는 할 일 ${each.solo}개는 빼고 셌어요.`}</p></div>}</section>
        {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
        {items.length > 0 && <div className="find"><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="이름, 장소, 후기 검색" aria-label="버킷 검색" /><select aria-label="보기" value={show} onChange={e => setShow(e.target.value)}>{SHOW.filter(([k]) => linked || !['turn', 'mine', 'other'].includes(k)).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>}
        {tab === 'all' && (items.length > 0 || cats.length > 0) && <div className="row sp"><button type="button" onClick={() => { setTidy(true); setSay(''); scrollTo(0, 0) }}>카테고리 정리</button>{!finding && <button type="button" onClick={() => keep(shut ? [] : [...cats.map(c => c.id), NONE])}>{shut ? '모두 펼치기' : '모두 접기'}</button>}</div>}
        {tab === 'all' ? groups.map(g => { const on = finding || !fold.includes(g.id); return <section key={g.id} className="card grp"><button type="button" className="gh" aria-expanded={on} disabled={finding} onClick={() => keep(on ? [...fold, g.id] : fold.filter(x => x !== g.id))}><h2>{g.name} <span>{g.sum.done}/{g.sum.all}</span></h2><span className="ar" aria-hidden="true">{on ? '▲' : '▼'}</span></button>
          {on && (g.list.length ? <ul className="list">{g.list.map(line)}</ul> : <p className="s">아직 담은 것이 없어요.</p>)}</section> })
          : list.length > 0 && <section className="card grp"><ul className="list">{list.map(line)}</ul></section>}
        {!list.length && <p className="s" role="status" style={{ textAlign: 'center' }}>{!items.length ? "'+ 추가'에서 가고 싶은 곳이나 함께 할 일을 담아보세요." : finding ? '맞는 버킷이 없어요.' : tab === 'todo' ? '아직 담은 할 일이 없어요.' : tab === 'place' ? '아직 담은 장소가 없어요.' : ''}</p>}
        {hid.length > 0 && !finding && <p className="s" style={{ textAlign: 'center' }}>숨긴 카테고리 {hid.length}개 · <button type="button" className="link" onClick={() => setAll(!all)}>{all ? '다시 숨기기' : '보기'}</button></p>}
        <button type="button" className="go" onClick={() => { setTab('add'); setSay(''); scrollTo(0, 0) }}>+ 추가하기</button>
        <p className="s" style={{ textAlign: 'center' }}>{linked ? "장소는 둘 다 후기를 남기면, 할 일은 둘 다 '했어요'를 누르면 채워져요. 우리 둘만 볼 수 있어요." : "장소는 후기를 남기면, 할 일은 '했어요'를 누르면 채워져요. 나만 볼 수 있어요."}</p></>}
    </>
  )
}
