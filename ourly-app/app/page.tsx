import { MeLink } from '@/components/MeLink'
import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'
import { CatIcon } from '@/components/CatIcon'
import { findKind, tone } from '@/lib/kinds'
import { loadKinds } from '@/lib/kinds-server'
import { CharacterImage } from '@/components/CharacterImage'
import { Heart } from '@/components/Heart'
import { InviteButton } from '@/components/InviteButton'
import { Memory, type Past } from '@/components/Memory'
import { MiniMap } from '@/components/MiniMap'
import { Rejoin, type Again } from '@/components/Rejoin'
import { eachSum, itemSum, toItems, type BucketRow, type Todo } from '@/lib/bucket'
import { parseCharacter } from '@/lib/characters'
import { loadUs } from '@/lib/couple'
import { dayCount, daysBetween, korean, today, upcoming } from '@/lib/dates'
import type { Place } from '@/lib/place'
import { Timeline } from '@/components/Timeline'
import { HOME_COOKIE, readHome, type HomeKey } from '@/lib/order'
import { KeepTix } from '@/components/KeepTix'
import { line, type Alert } from '@/lib/alerts'
import { tripOn, type Trip } from '@/lib/trip'
import { headline, type Memo } from '@/lib/memo'
import type { Talk } from '@/lib/talk'
import { clock, nightOf, ourPlans } from '@/lib/plan'
import { signPhotos, small, withThumbs, type Post } from '@/lib/feed'
import { area, sidoNames, sidoOf } from '@/lib/recent'

const Line = ({ d, dash }: { d: string; dash?: boolean }) => <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="var(--red)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash ? '2.5 2.5' : undefined} aria-hidden="true"><path d={d} /></svg>
const CAL = 'M4 8.500A3.500 3.500 0 0 1 7.500 5h9A3.500 3.500 0 0 1 20 8.500v8a3.500 3.500 0 0 1-3.500 3.500h-9A3.500 3.500 0 0 1 4 16.500ZM4 10h16M8 3v4M16 3v4M8.500 14h.1M12 14h.1M15.500 14h.1'

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string; ended?: string }> }) {
  const q = await searchParams, { db, me, partner, couple, way } = await loadUs()
  const cats = await loadKinds(), now = today(), on = couple?.status === 'active' && partner
  const pick = 'id, name, category, address, ends_on'
  const [events, plans, bucket, mine, rep, popups, feed, news, todos, again, past, goals, dates, talk, memos, away] = await Promise.all([
    couple ? db.from('anniversaries').select('id, title, on_date, yearly').eq('couple_id', couple.id).order('on_date') : { data: [] },
    db.from('courses').select('id, title, on_date').is('done_on', null).gte('on_date', now),
    db.rpc('our_bucket'), db.rpc('our_places'),
    couple ? db.from('rep_requests').select('requested_by').eq('couple_id', couple.id).maybeSingle() : { data: null },
    db.from('places').select(pick).eq('is_public', true).eq('status', 'open').gte('ends_on', now).order('ends_on').limit(4),
    db.rpc('feed', { which: 'us', size: 3 }), db.rpc('alerts'), db.rpc('our_todos'), on ? { data: null } : db.rpc('my_rejoin'), db.rpc('our_memory'), db.rpc('our_goals'), ourPlans(db), db.rpc('talks', { which: 'hot', size: 1 }), db.rpc('our_memos', { size: 1 }), db.rpc('our_trips')])
  const fresh = (news.data as { fresh: number } | null)?.fresh ?? 0
  const shots = (feed.data ?? []) as Post[], old = past.data as { kind: 'year' | 'day' | 'month'; n: number; day: string; posts: Post[] } | null
  const ours = (mine.data ?? []) as Place[], been = ours.filter(p => p.visited_on), seen = new Set(ours.map(p => p.id))
  // 하루 동안 같은 추천이 보이도록 날짜로 시작점을 정한다. 지역은 우리가 가장 많이 담은 곳.
  const towns = ours.map(p => sidoOf(p.address)).filter(Boolean), town = [...new Set(towns)].sort((a, b) => towns.filter(t => t === b).length - towns.filter(t => t === a).length)[0] ?? '서울'
  const h = createHash('md5').update(now + me.id).digest('hex'), start = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`
  const near = () => db.from('places').select(pick).eq('is_public', true).eq('status', 'open').is('ends_on', null).in('sido', sidoNames(town)).order('id').limit(12)
  const [after, before, urls] = await Promise.all([near().gte('id', start), near().lt('id', start), signPhotos(db, withThumbs([...shots, ...(old?.posts ?? [])].flatMap(p => p.photos.slice(0, 1))), me.id)])
  const some = [...(after.data ?? []), ...(before.data ?? [])].slice(0, 12)
  const ideas = [...(popups.data ?? []), ...some].filter(p => !seen.has(p.id)).slice(0, 8) as unknown as Place[]
  const items = toItems((bucket.data ?? []) as BucketRow[], (todos.data ?? []) as Todo[], [], !!on, now), sum = itemSum(items), each = eachSum(items)
  const trips = (away.data ?? []) as Trip[], trip = tripOn(trips, now)
  const told = ((news.data as { list: Alert[] } | null)?.list ?? []).find(a => a.fresh && ['plan_new', 'plan_edit', 'plan_off', 'trip_new', 'trip_edit'].includes(a.kind))
  const next = upcoming({ since: couple?.since ?? null, wed: on ? couple.wed : null, people: on ? [me, partner] : [me], events: events.data ?? [], courses: (plans.data ?? []) as never, goals: goals.data ?? [], plans: dates.filter(p => p.day > now), trips }, now)[0]
  const wed = on ? couple.wed : null, wedLine = wed ? wed > now ? `결혼식 D-${daysBetween(now, wed)}` : `결혼 ${dayCount(wed, now).toLocaleString('ko')}일째` : ''
  const memory: Past | null = old && { title: old.kind === 'year' ? `${old.n}년 전 오늘` : old.kind === 'day' ? '100일 전 오늘' : '한 달 전 오늘', day: old.day, more: [...new Set(old.posts.flatMap(p => p.place?.name ?? []))].join(', '), shots: old.posts.map(p => ({ id: p.id, url: p.photos.length ? small(urls, p.photos[0]) ?? '' : `https://i.ytimg.com/vi/${p.videos[0]}/hqdefault.jpg` })) }
  const bigWed = !!wed && wed <= now && couple?.main_day === 'wed', sinceLine = bigWed && couple?.since ? `만난 지 ${dayCount(couple.since, now).toLocaleString('ko')}일` : ''
  const kinds = on ? [me, partner].map(p => parseCharacter(p.character_key).kind) : [], together = kinds.includes('peach') && kinds.includes('butter')
  const other = partner?.character_key ?? (parseCharacter(me.character_key).kind === 'butter' ? 'peach' : 'butter')
  const hot = (talk.data as Talk[] | null)?.[0]
  const memo = (memos.data as Memo[] | null)?.[0]
  const day = nightOf(dates, now)
  const box: Record<HomeKey, ReactNode> = {
    cal: <>
        {trip && <Link className="strip" href={`/calendar?day=${now}`}><span aria-hidden="true" style={{ fontSize: 28 }}>🧳</span><span><span className="s">여행 {daysBetween(trip.start, now) + 1}일차</span><b>{trip.title}</b></span><span aria-hidden="true">›</span></Link>}
        <KeepTix plans={dates} today={now} />
        {day.length > 0 && <section className="card"><div className="row sp"><h2>오늘의 일정</h2><Link className="more" href={`/calendar?plan=${day[0].id}`}>캘린더 ›</Link></div><Timeline plans={day} today={now} linked={!!on} /></section>}
        <Link className="strip" href={next?.course ? `/courses?id=${next.course}` : next?.bucket ? `/bucket?id=${next.bucket}` : next?.plan ? `/calendar?plan=${next.plan}` : next?.trip ? `/calendar?trip=${next.trip}` : '/calendar'}><Line d={CAL} /><span><span className="s">캘린더 · 다가오는 날</span><b>{next ? `${next.title} · ${korean(next.date)}${next.at ? ` ${clock(next.at)}` : ''}` : '데이트 일정을 잡아보세요'}</b></span>{next && <b className="left">{next.left ? `D-${next.left}` : '오늘'}</b>}<span aria-hidden="true">›</span></Link>
    </>,
    bucket: <>
        <Link className="strip" href="/bucket"><Heart state={sum.all && sum.done === sum.all ? 2 : sum.done ? 1 : 0} size={50} />
          <span><span className="s">{on ? '우리' : '내'} 버킷리스트</span><b>{sum.all ? `${sum.all}개 중 ${sum.done}개 채웠어요` : '하고 싶은 것을 담아보세요'}</b>{on && each.all > 0 && <span className="s">나 {each.mine}개 · {partner.nickname} {each.other}개{each.all > each.mine && <> · <b className="lf">나는 {each.all - each.mine}개 남음</b></>}</span>}<span className="bar"><i style={{ width: `${sum.all ? sum.done / sum.all * 100 : 0}%` }} /></span></span><span aria-hidden="true">›</span></Link>
    </>,
    memo: <>
        {!memos.error && <Link className="strip" href={memo ? '/memo' : '/memo?new=1'}><Line d="M7.500 4h9A2.500 2.500 0 0 1 19 6.500V14l-6 6H7.500A2.500 2.500 0 0 1 5 17.500v-11A2.500 2.500 0 0 1 7.500 4ZM19 14h-3.500a2.500 2.500 0 0 0-2.500 2.500V20M8.500 8.500h7M8.500 12h4" /><span><span className="s">{on ? '우리' : '내'} 메모장</span><b className="cut">{memo ? on && !memo.shared ? '나만 보는 메모가 있어요' : headline(memo) : '잊지 않게 적어두세요'}</b></span><span aria-hidden="true">›</span></Link>}
    </>,
    kinds: <>
        <nav className="kinds" aria-label="장소 종류">{cats.filter(k => k.shown).map(k => <Link key={k.key} href={`/map?kind=${encodeURIComponent(k.key)}`} style={tone(k.color)}><CatIcon icon={k.icon} />{k.label}</Link>)}</nav>
    </>,
    map: <>
        <section className="stack"><div className="row sp"><h2>데이트 지도</h2><Link className="more" href="/map">전체 보기 ›</Link></div>
          <Link className="mapcard" href="/map"><MiniMap places={ours} /><span>주변 데이트 장소 보기 ›</span></Link>
          <p className="s">{ours.length ? `${on ? '우리' : '내'} 장소 ${ours.length}곳 중 ${been.length}곳에 다녀왔어요` : '가고 싶은 곳을 저장하면 여기에 모여요'}</p></section>
    </>,
    feed: <>
        <section className="stack"><div className="row sp"><h2>OUR FEED</h2><Link className="more" href="/feed">전체 보기 ›</Link></div>
          {shots.length ? <div className="shots">{shots.map(p => <Link key={p.id} href={`/feed?id=${p.id}`} aria-label={`${korean(p.day)} 사진 보기`}>{p.photos.length ? small(urls, p.photos[0]) && <img src={small(urls, p.photos[0])} alt="" /> : <img src={`https://i.ytimg.com/vi/${p.videos[0]}/hqdefault.jpg`} alt="" />}</Link>)}</div> : <Link className="first" href="/feed?new=1">첫 데이트 사진 올리기</Link>}</section>
        {memory && <Memory m={memory} today={now} />}
    </>,
    talk: <>
        <Link className="strip" href={hot ? `/talk?id=${hot.id}` : '/talk?new=1'}><Line d="M4 7.500A3.500 3.500 0 0 1 7.500 4h9A3.500 3.500 0 0 1 20 7.500v5a3.500 3.500 0 0 1-3.500 3.500H12l-4.500 4v-4A3.500 3.500 0 0 1 4 12.500Z" /><span><span className="s">커뮤니티{hot && ` · ${hot.options.length ? `${hot.votes}명 투표 · ` : ''}댓글 ${hot.notes}`}</span><b>{hot ? hot.title : '궁금한 걸 물어보세요'}</b></span><span aria-hidden="true">›</span></Link>
    </>,
    ideas: <>
        <section className="stack"><div className="row sp"><h2>오늘 이런 데이트 어때요?</h2><Link className="more" href="/pick">랜덤 뽑기 ›</Link></div>
          {ideas.length ? <div className="ideas">{ideas.map(p => { const left = p.ends_on ? daysBetween(now, p.ends_on) : -1; const k = findKind(cats, p.category); return <Link key={p.id} href={`/map?id=${p.id}`}><span style={tone(k.color)}><CatIcon icon={k.icon} size={44} /><i>{p.ends_on ? left ? `${left}일 남음` : '오늘까지' : k.label}</i></span><b>{p.name}</b><span className="s">{area(p)}</span></Link> })}</div>
            : <p className="s">새로운 장소를 준비하고 있어요. 지도에서 직접 추가할 수도 있어요.</p>}</section>
    </>,
    more: <>
        <section className="stack"><h2>{on ? '둘이 같이' : '더 둘러보기'}</h2><div className="tiles four" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Link href="/pick"><Line d="M4 8.500A4.500 4.500 0 0 1 8.500 4h7A4.500 4.500 0 0 1 20 8.500v7a4.500 4.500 0 0 1-4.500 4.500h-7A4.500 4.500 0 0 1 4 15.500ZM8.500 8.500h.1M15.500 15.500h.1M12 12h.1M15.500 8.500h.1M8.500 15.500h.1" />랜덤 추천</Link>
          <Link href="/stamps"><Line d="M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17ZM8.500 12.300l2.500 2.500 4.500-5" />스탬프</Link>
          <Link href="/stats"><Line d="M5 20v-7M12 20V5M19 20v-10" />{on ? '우리' : '내'} 통계</Link>
          <Link href="/courses"><Line d="M6 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM18 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM8.500 18H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6" />데이트 코스</Link>
          <Link href="/been"><Line d="M4 6.500l5-2 6 2 5-2v13l-5 2-6-2-5 2ZM9 4.500v13M15 6.500v13" />지도 채우기</Link>
          <Link href="/territory"><Line d="M7 4h10v5a5 5 0 0 1-10 0ZM7 6H4c0 3 1 4.500 3.500 5M17 6h3c0 3-1 4.500-3.500 5M12 14v4M8.500 20h7" />점령 지도</Link></div></section>
    </>,
  }
  return (
    <>
      <header className="top"><div><img src="/logo.webp" alt="Ourly" width={160} height={82} /><span className="row" style={{ flexWrap: 'nowrap' }}><Link className="btn back" href="/map?find=1" aria-label="장소 검색"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6" /><path d="M15 15l5 5" /></svg></Link><Link className="btn back bell" href="/alerts" aria-label={`알림 ${fresh}개`}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15ZM10 21h4" /></svg>{fresh > 0 && <i>{fresh > 99 ? '99+' : fresh}</i>}</Link><MeLink intro /></span></div></header>
      <main>
        {told && <Link className="strip told" href={line(told)[1]}><span aria-hidden="true" style={{ fontSize: 24 }}>🔔</span><span><b>{line(told)[0]}</b></span><span aria-hidden="true">›</span></Link>}
        <section className="hero" aria-label="우리">
          <svg viewBox="0 0 358 112" aria-hidden="true"><path d="M30 4H142C190 4 204 36 222 66L170 96H30A28 28 0 0 1 2 68V32A28 28 0 0 1 30 4Z" fill="light-dark(#fff0f4,#4d3841)" /><path d="M206 14c-6-3-9-6-8.500-10 .5-3 5-4.500 7-1 1-4 6-4 7-.5 1 4-1.500 8-5.500 11.500Z" fill="#f58bab" /></svg>
          <div className="duo2">{together ? <img src="/characters/couple.webp" alt="" width={944} height={463} /> : <><CharacterImage value={me.character_key} joy={!!on} /><span className={on ? '' : 'off'}><CharacterImage value={other} joy={!!on} /></span></>}</div>
          <svg viewBox="0 0 358 112" aria-hidden="true"><path d="M30 96H128C172 93 200 84 240 80 284 76 326 80 358 86V92C330 95 300 96 260 96Z" fill="light-dark(#fee6ed,#4a363e)" /><path d="M134 95C172 93 200 84 240 80 284 76 326 80 358 86" fill="none" stroke="light-dark(#ee86a4,#c4687f)" strokeWidth="2.400" strokeLinecap="round" /></svg>
          <Link href="/calendar">{couple?.since || bigWed ? <><b>D+{dayCount(bigWed ? wed! : couple!.since!, now).toLocaleString('ko')}</b><span>{on ? couple!.name || `${me.nickname} ♥ ${partner.nickname}` : '처음 만난 날부터'}</span>{(bigWed ? '결혼한 날부터' : wedLine) && <span className="wed">{bigWed ? sinceLine || '결혼한 날부터' : wedLine}</span>}</> : <><b className="sm">만난 날 등록하기 ›</b><span>디데이가 자동으로 채워져요</span></>}</Link>
        </section>
        {q.welcome && on && <p className="note" role="status">{partner.nickname}님과 연결됐어요!</p>}
        {q.ended && !on && <p className="note" role="status">연결을 끊었어요. 함께 쓴 기록은 30일 뒤에 지워져요. 그 전에는 <Link href="/settings#link">마이</Link>에서 다시 연결할 수 있어요.</p>}
        {on && rep.data && rep.data.requested_by !== me.id && <p className="note">대표자를 바꾸자는 요청이 왔어요. <Link href="/settings">마이에서 확인</Link></p>}
        {again.data?.state === 'got' && <Rejoin r={again.data as Again} />}
        {!on && (way === 'solo' && !couple ? <details className="card"><summary>연인이 있나요? 우리로 연결하기</summary><p className="s" style={{ margin: '8px 0' }}>초대 링크를 보내면 디데이, 사진, 버킷리스트를 둘이 함께 쓸 수 있어요.</p><InviteButton waiting={false} /></details> : <section className="card"><h2>{couple ? '상대방을 기다리고 있어요' : '둘이 함께 써요'}</h2><InviteButton waiting={!!couple} /></section>)}
        {readHome((await cookies()).get(HOME_COOKIE)?.value).filter(o => o.on).map(o => <Fragment key={o.key}>{box[o.key]}</Fragment>)}
        <Link className="link" style={{ justifySelf: 'center' }} href="/settings#order">우리 탭 순서 바꾸기</Link>
      </main>
    </>
  )
}
