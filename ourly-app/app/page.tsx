import Link from 'next/link'
import { addAnniversary, deleteAnniversary, saveSince } from './actions'
import { Heart } from '@/components/Heart'
import { ActionForm } from '@/components/ActionForm'
import { CharacterImage } from '@/components/CharacterImage'
import { InviteButton } from '@/components/InviteButton'
import { parseCharacter } from '@/lib/characters'
import { bucketSum, type BucketRow } from '@/lib/bucket'
import { loadUs } from '@/lib/couple'
import { dayCount, korean, today, upcoming } from '@/lib/dates'

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string; ended?: string }> }) {
  const q = await searchParams
  const { db, me, partner, couple } = await loadUs()
  const now = today(), on = couple?.status === 'active' && partner
  const { data: events } = couple ? await db.from('anniversaries').select('id, title, on_date, yearly').eq('couple_id', couple.id).order('on_date') : { data: [] }
  const { data: plans } = await db.from('courses').select('id, title, on_date').is('done_on', null).gte('on_date', now)
  const { data: bucket } = await db.rpc('our_bucket')
  const sum = bucketSum((bucket ?? []) as BucketRow[], !!on, now)
  const { data: rep } = couple ? await db.from('rep_requests').select('requested_by').eq('couple_id', couple.id).maybeSingle() : { data: null }
  const list = upcoming({ since: couple?.since ?? null, people: on ? [me, partner] : [me], events: events ?? [], courses: plans ?? [] }, now)
  const kinds = on ? [me, partner].map(p => parseCharacter(p.character_key).kind) : []
  const together = kinds.includes('peach') && kinds.includes('butter')
  const pair = kinds[0] === 'peach' ? [me, partner] : [partner, me]
  return (
    <>
      <header className="top"><div><img src="/logo.webp" alt="Ourly" width={160} height={82} /><span className="row"><Link className="btn go" href="/map">지도</Link><Link className="btn" href="/settings">설정</Link></span></div></header>
      <section className="scene">
        <div className="dday">
          {couple?.since ? <><b>만난 지 {dayCount(couple.since, now).toLocaleString('ko')}일</b>{list[0] && <span>{list[0].left ? `${list[0].title}까지 D-${list[0].left}` : `오늘은 ${list[0].title}!`}</span>}</>
            : <><b style={{ fontSize: 26 }}>만난 날을 등록해보세요</b><span className="s">디데이와 기념일이 자동으로 채워져요</span></>}
        </div>
        {together ? <div className="pair"><img src="/characters/couple.webp" alt="" width={944} height={463} /><div>{pair.map(p => <b key={p!.id}>{p!.nickname}</b>)}</div></div>
          : <div className="duo"><div className="who"><CharacterImage value={me.character_key} joy={!!on} /><b>{me.nickname}</b></div>
            <div className={`who ${on ? '' : 'off'}`}><CharacterImage value={partner?.character_key ?? (parseCharacter(me.character_key).kind === 'butter' ? 'peach' : 'butter')} joy={!!on} /><b>{partner?.nickname ?? '상대방'}</b></div></div>}
      </section>
      <main>
        {q.welcome && on && <p className="note" role="status">{partner.nickname}님과 연결됐어요!</p>}
        {q.ended && !on && <p className="note" role="status">연결을 끊었어요. 함께 쓴 기록은 30일 뒤에 지워져요.</p>}
        {on && rep && rep.requested_by !== me.id && <p className="note">대표자를 바꾸자는 요청이 왔어요. <Link href="/settings">설정에서 확인</Link></p>}
        {!on && <section className="card"><h2>{couple ? '상대방을 기다리고 있어요' : '둘이 함께 써요'}</h2><InviteButton waiting={!!couple} /></section>}
        <Link className="card bucket" href="/bucket"><Heart state={sum.all && sum.done === sum.all ? 2 : sum.done ? 1 : 0} size={54} />
          <span><span className="s">{on ? '우리' : '내'} 버킷리스트</span><b>{sum.all ? `${sum.all}곳 중 ${sum.done}곳 채웠어요` : '가고 싶은 곳을 담아보세요'}</b>{sum.turn > 0 && <span className="s">내 후기를 기다리는 곳 {sum.turn}곳</span>}<span className="bar"><i style={{ width: `${sum.all ? sum.done / sum.all * 100 : 0}%` }} /></span></span></Link>
        <section className="card">
          <h2>다가오는 날</h2>
          {list.length ? <ul className="list">{list.slice(0, 8).map(e => (
            <li key={e.id ?? e.course ?? e.title}><span className="d">{e.left ? `D-${e.left}` : '오늘'}</span><span className="x"><b>{e.course ? <Link href={`/courses?id=${e.course}`}>{e.title}</Link> : e.title}</b><br /><span className="s">{korean(e.date)}{e.course && ' · 데이트 코스'}</span></span>
              {e.id && <ActionForm action={deleteAnniversary} label="삭제" confirm="지울까요?" primary={false}><input type="hidden" name="id" value={e.id} /></ActionForm>}</li>
          ))}</ul> : <p className="s">생일이나 만난 날을 등록하면 여기에 모여요.</p>}
        </section>
        <section className="card"><h2>처음 만난 날</h2><ActionForm action={saveSince} label="저장"><label>날짜<input type="date" name="since" max={now} defaultValue={couple?.since ?? ''} key={couple?.since ?? ''} /></label></ActionForm></section>
        <section className="card"><h2>기념일 추가</h2><ActionForm action={addAnniversary} label="추가"><label>이름<input name="title" required maxLength={30} placeholder="예: 첫 여행" /></label><label>날짜<input type="date" name="date" required /></label><label className="check"><input type="checkbox" name="yearly" defaultChecked />매년 반복</label></ActionForm></section>
      </main>
    </>
  )
}
