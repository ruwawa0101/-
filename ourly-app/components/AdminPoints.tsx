'use client'
import { useState } from 'react'
import { ago } from '@/lib/dates'
import { CharacterImage } from './CharacterImage'
import { useAdmin } from './useAdmin'

type Row = { id: string; nickname: string; character_key: string; recent: number; total: number; cut: boolean }
type Been = { all_cut: boolean; list: { place: string; name: string; area: string; at: string; checked: boolean; cut: boolean }[] }
/** 운영자: 글 점수를 켜고 끄고, 이상한 점수를 뺀다. */
export function AdminPoints() {
  const { data, say, err, busy, run } = useAdmin<{ post_points: boolean; list: Row[] }>('admin_points'), [sel, setSel] = useState<Row | null>(null)
  if (sel) return <One m={sel} onClose={() => setSel(null)} />
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {!data ? <p className="s">불러오는 중이에요…</p> : <><section className="card"><div className="row sp" style={{ flexWrap: 'nowrap' }}><p><b>피드 글만 올려도 점수 주기</b><br /><span className="s">끄면 현장 방문 인증만 점수가 돼요. 지금까지 쌓인 글 점수도 함께 빠지고, 다시 켜면 돌아와요.</span></p><button type="button" className="onoff" role="switch" aria-checked={data.post_points} aria-label="피드 글 점수" disabled={busy} onClick={() => run('set_post_points', { on_: !data.post_points }, data.post_points ? '글 점수를 껐어요. 점령을 다시 계산했어요.' : '글 점수를 켰어요. 점령을 다시 계산했어요.')}><i /></button></div></section>
        <section className="card"><h2>최근 7일에 점수를 많이 얻은 회원</h2>{data.list.length ? <ul className="list">{data.list.map(m => <li key={m.id}><span className="ava"><CharacterImage value={m.character_key} /></span><span className="x"><b>{m.nickname}</b> {m.cut && <span className="tag">뺀 점수 있음</span>}<br /><span className="s">최근 {m.recent}곳 · 모두 {m.total}곳</span></span><button type="button" onClick={() => setSel(m)}>보기</button></li>)}</ul> : <p className="s">아직 점수를 얻은 회원이 없어요.</p>}</section></>}
    </>
  )
}
function One({ m, onClose }: { m: Row; onClose: () => void }) {
  const { data, say, err, busy, run } = useAdmin<Been>('admin_points_of', JSON.stringify({ who: m.id })), cut = (place: string | null, on: boolean) => run('cut_points', { who: m.id, place, on_: on }, on ? '점수에서 뺐어요.' : '점수를 돌려줬어요.')
  return (
    <>
      <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={onClose}>‹ 목록으로</button><h2>{m.nickname}님의 점수</h2>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {!data ? <p className="s">불러오는 중이에요…</p> : <><button type="button" disabled={busy} onClick={() => cut(null, !data.all_cut)}>{data.all_cut ? '이 회원 점수 모두 돌려주기' : '이 회원 점수 모두 빼기'}</button>
        <section className="card"><ul className="list">{data.list.map(p => <li key={p.place} style={{ opacity: p.cut || data.all_cut ? .55 : 1 }}><span className="x"><b>{p.name}</b> <span className="tag">{p.checked ? '방문 인증' : '피드 글'}</span><br /><span className="s">{p.area} · {ago(p.at)}</span></span><button type="button" disabled={busy || data.all_cut} onClick={() => cut(p.place, !p.cut)}>{p.cut ? '돌려주기' : '빼기'}</button></li>)}</ul></section>
        <p className="s">연결한 회원은 둘의 점수를 합쳐요. 상대방이 다녀온 곳은 상대방 점수에서 따로 빼야 해요.</p></>}
    </>
  )
}
