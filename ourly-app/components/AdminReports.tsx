'use client'
import { useEffect, useState } from 'react'
import { ago } from '@/lib/dates'
import { REASONS, signPhotos } from '@/lib/feed'
import { SuspendForm } from './SuspendForm'
import { useAdmin } from './useAdmin'

type View = { author: string; text: string; photos?: string[]; videos?: string[]; where?: string; hidden: boolean }
type Report = { kind: string; item: string; n: number; reasons: (keyof typeof REASONS)[]; at: string; view: View | null; nickname: string | null; stopped: string | null }
const KIND: Record<string, string> = { post: '글', review: '장소 후기', comment: '댓글', profile: '프로필', inquiry: '문의', course: '코스', course_review: '코스 후기', talk: '커뮤니티 글', talk_note: '커뮤니티 댓글' }
/** 운영자: 신고된 것만 보고 가리거나 그대로 둔다. */
export function AdminReports() {
  const [done, setDone] = useState(false), { db, data, say, err, busy, run } = useAdmin<Report[]>('admin_reports', JSON.stringify({ done })), [urls, setUrls] = useState<Record<string, string>>({}), [stop, setStop] = useState('')
  useEffect(() => { if (data) signPhotos(db, data.flatMap(r => r.view?.photos ?? [])).then(setUrls) }, [db, data])
  return (
    <>
      <div className="row"><button type="button" aria-pressed={!done} onClick={() => setDone(false)}>확인할 것</button><button type="button" aria-pressed={done} onClick={() => setDone(true)}>처리한 것</button></div>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {!data ? <p className="s">불러오는 중이에요…</p> : !data.length ? <p className="s">{done ? '처리한 신고가 없어요.' : '확인할 신고가 없어요.'}</p> : data.map(r => { const v = r.view, id = r.kind + r.item, act = (hide: boolean, text: string) => run('answer_report', { kind: r.kind, item: r.item, hide }, text); return (
        <section key={id} className="card" aria-label={`${KIND[r.kind]} 신고`}><div className="row sp"><h2>{KIND[r.kind]}</h2><span className="s">{r.n}명 신고 · {ago(r.at)}</span></div>
          <p>{r.reasons.map(x => <span key={x} className="tag" style={{ marginRight: 6 }}>{REASONS[x]}</span>)}{v?.hidden && <span className="tag">지금 가려짐</span>}</p>
          {v ? <><p className="s">{r.nickname ?? '떠난 회원'}{v.where && ` · ${v.where}`}{r.stopped && ' · 정지 중'}</p>{v.text.trim() && <p className="note" style={{ whiteSpace: 'pre-wrap' }}>{v.text}</p>}
            {!!v.photos?.length && <div className="shots">{v.photos.map(p => urls[p] && <a key={p} href={urls[p]} target="_blank" rel="noopener noreferrer"><img src={urls[p]} alt="신고된 사진" /></a>)}</div>}{v.videos?.map(x => <a key={x} href={`https://youtu.be/${x}`} target="_blank" rel="noopener noreferrer">유튜브 영상 확인</a>)}</> : <p className="s">이미 지워졌어요.</p>}
          <div className="row">{r.kind === 'inquiry' || !v ? <button type="button" className="go" disabled={busy} onClick={() => act(false, '처리했어요.')}>확인했어요</button> : <>{(!done || !v.hidden) && <button type="button" className="go" disabled={busy} onClick={() => act(true, '가렸어요. 쓴 사람과 상대방에게만 보여요.')}>가리기</button>}{(!done || v.hidden) && <button type="button" disabled={busy} onClick={() => act(false, '문제없음으로 두었어요. 모두에게 보여요.')}>{done ? '다시 보이기' : '문제없어요'}</button>}</>}
            {v && !r.stopped && <button type="button" onClick={() => setStop(stop === id ? '' : id)}>회원 정지</button>}</div>
          {stop === id && v && <SuspendForm busy={busy} onClose={() => setStop('')} onSend={(days, reason) => run('suspend_member', { who: v.author, days, reason }, `${r.nickname}님을 정지했어요.`, () => setStop(''))} />}</section>) })}
      <p className="s">세 명이 신고하면 확인할 때까지 자동으로 가려져요. 신고되지 않은 비공개 글과 사진은 이 화면에 나오지 않아요.</p>
    </>
  )
}
