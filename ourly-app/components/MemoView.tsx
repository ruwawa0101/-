'use client'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { errorText } from '@/lib/errors'
import { lines, MEMO_COLORS, MEMO_MAX, type Memo } from '@/lib/memo'
import { createClient } from '@/lib/supabase/client'
import { Choose } from './Choose'

const when = (at: string) => new Date(at).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' })
export function MemoView({ first, linked, fresh }: { first: Memo[]; linked: boolean; fresh: boolean }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState(first), [edit, setEdit] = useState<Memo | 'new' | null>(fresh ? 'new' : null), [ask, setAsk] = useState(''), [q, setQ] = useState(''), [err, setErr] = useState(''), [gone, setGone] = useState<{ memo: string; item: string; at: number; done: boolean } | null>(null), [busy, start] = useTransition()
  // 쓰는 동안 카드가 자리를 옮기지 않도록, keep이면 지금 순서를 그대로 둔다.
  const load = useCallback(async (keep = false) => { const { data } = await db.rpc('our_memos'); if (data) setList(old => { const all = data as Memo[]; if (!keep) return all; const at = new Map(old.map((m, i) => [m.id, i])); return [...all].sort((a, b) => (at.get(a.id) ?? -1) - (at.get(b.id) ?? -1)) }) }, [db])
  const run = (name: string, args: object, keep = false, ok?: () => void) => start(async () => { setErr(''); setGone(null); const { error } = await db.rpc(name, args); if (error) setErr(errorText(error)); else ok?.(); await load(keep); setAsk('') })
  // 상대방이 바꾼 내용도 보이게, 화면을 보고 있는 동안 가끔 새로 읽는다.
  useEffect(() => { if (edit) return; const again = () => { if (!document.hidden) load(true) }, t = setInterval(again, 20000); document.addEventListener('visibilitychange', again); return () => { clearInterval(t); document.removeEventListener('visibilitychange', again) } }, [edit, load])
  const shown = list.filter(m => !q.trim() || `${m.title ?? ''} ${m.body}`.toLowerCase().includes(q.trim().toLowerCase()))
  if (edit) return <MemoForm now={edit === 'new' ? null : edit} linked={linked} onClose={() => { setEdit(null); load() }} />
  return <>
    <button type="button" className="go" onClick={() => setEdit('new')}>+ 메모 쓰기</button>
    {list.length > 5 && <input type="search" aria-label="메모 찾기" placeholder="메모 찾기" value={q} onChange={e => setQ(e.target.value)} />}
    {err && <p className="err" role="alert">{err}</p>}
    {!shown.length && <section className="card"><h2>{list.length ? '찾는 메모가 없어요' : '첫 메모를 남겨보세요'}</h2>{!list.length && <p className="s">장볼 것, 여행 준비물, 서로에게 남기는 말처럼 {linked ? '둘이 함께' : '편하게'} 적어두세요.</p>}</section>}
    {shown.map(m => <article key={m.id} className={`card memo c${m.color}`} id={m.id}>
      {m.title && <h2>{m.title}</h2>}
      <p className="s">{[m.pinned && '맨 위 고정', linked && (m.shared ? '우리 메모' : '나만 보기'), `${m.me ? '내가' : m.who ? `${m.who}님이` : ''} ${when(m.at)} 씀`].filter(Boolean).join(' · ')}</p>
      {m.checklist ? <ul>{lines(m.body).map(l => <li key={`${l.n}${l.text}`} className="row sp"><label className="check"><input type="checkbox" checked={l.done} disabled={busy} onChange={() => run('tick_memo', { memo: m.id, line: l.n, item: l.text, done: !l.done }, true)} /><span className={l.done ? 'did' : ''}>{l.text}</span></label><button type="button" className="x" aria-label={`${l.text} 지우기`} disabled={busy} onClick={() => run('drop_memo_line', { memo: m.id, line: l.n, item: l.text }, true, () => setGone({ memo: m.id, item: l.text, at: l.n, done: l.done }))}>×</button></li>)}</ul> : m.body && <button type="button" className="txt" aria-label="내용 고치기" onClick={() => setEdit(m)}>{m.body}</button>}
      {gone?.memo === m.id && <p className="note row sp" role="status"><span>한 줄을 지웠어요.</span><button type="button" className="link" disabled={busy} onClick={() => run('add_memo_line', { memo: m.id, item: gone.item, at: gone.at, done: gone.done }, true)}>되돌리기</button></p>}
      <AddLine checklist={m.checklist} busy={busy} onAdd={(item, ok) => run('add_memo_line', { memo: m.id, item }, true, ok)} />
      {ask === m.id ? <div className="row note"><span>{m.shared ? '상대방에게서도 지워져요. 지울까요?' : '이 메모를 지울까요?'}</span><button type="button" className="go" disabled={busy} onClick={() => run('delete_memo', { memo: m.id })}>지우기</button><button type="button" disabled={busy} onClick={() => setAsk('')}>취소</button></div>
        : <div className="row"><button type="button" className="link" disabled={busy} onClick={() => setEdit(m)}>고치기</button><button type="button" className="link" disabled={busy} onClick={() => run('pin_memo', { memo: m.id, pinned: !m.pinned })}>{m.pinned ? '고정 풀기' : '맨 위로'}</button><button type="button" className="link" disabled={busy} onClick={() => setAsk(m.id)}>지우기</button></div>}
    </article>)}
  </>
}
/** 카드에서 바로 한 줄 더하기. 넣은 뒤에도 칸이 열려 있어 이어서 적을 수 있다. */
function AddLine({ checklist, busy, onAdd }: { checklist: boolean; busy: boolean; onAdd: (item: string, ok: () => void) => void }) {
  const [v, setV] = useState('')
  return <form className="row addline" onSubmit={e => { e.preventDefault(); if (v.trim() && !busy) onAdd(v, () => setV('')) }}><input value={v} maxLength={200} enterKeyHint="done" aria-label="바로 추가하기" placeholder={checklist ? '+ 할 것 추가' : '+ 이어서 적기'} onChange={e => setV(e.target.value)} />{v.trim() && <button className="go" disabled={busy}>추가</button>}</form>
}
function MemoForm({ now, linked, onClose }: { now: Memo | null; linked: boolean; onClose: () => void }) {
  const db = useMemo(() => createClient(), []), [title, setTitle] = useState(now?.title ?? ''), [body, setBody] = useState(now?.body ?? ''), [checklist, setChecklist] = useState(now?.checklist ?? false), [pinned, setPinned] = useState(now?.pinned ?? false), [color, setColor] = useState<number>(now?.color ?? 0), [solo, setSolo] = useState(now ? !now.shared : false), [err, setErr] = useState(''), [busy, start] = useTransition()
  const save = () => start(async () => {
    setErr('')
    const { error } = await db.rpc('save_memo', { body: checklist ? body : body.replace(/^✓ /gm, ''), checklist, pinned, color, shared: !solo, memo: now?.id ?? null, ver: now?.ver ?? null, ...(title.trim() || now?.title ? { title } : {}) })
    if (error) setErr(errorText(error)); else onClose()
  })
  return (
    <form className="card" onSubmit={e => { e.preventDefault(); if (title.trim() || body.trim()) save(); else setErr('제목이나 내용을 적어주세요.') }}>
      <h2>{now ? '메모 고치기' : '메모 쓰기'}</h2>
      <label>제목<input value={title} maxLength={40} onChange={e => setTitle(e.target.value)} placeholder="예: 여행 준비물" /></label>
      <label>내용<textarea rows={8} maxLength={MEMO_MAX} value={body} onChange={e => setBody(e.target.value)} placeholder={checklist ? '한 줄에 하나씩 적어요\n예: 여권\n충전기\n커플 잠옷' : '예: 다음 달 여행은 바다로!'} /></label>
      <label className="check"><input type="checkbox" checked={checklist} onChange={e => setChecklist(e.target.checked)} />체크리스트로 쓰기</label>
      <label className="check"><input type="checkbox" checked={pinned} onChange={e => setPinned(e.target.checked)} />맨 위에 고정</label>
      {linked && (!now || now.mine) && <label className="check"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} />나만 보기</label>}
      <Choose show wide label="색" value={color} list={MEMO_COLORS as readonly (readonly [number, string])[]} onPick={setColor} />
      {linked && <p className="s">{solo ? '상대방에게는 보이지 않아요.' : '둘이 함께 보고 고칠 수 있어요.'} 비밀번호나 카드번호는 적지 마세요.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '저장'}</button><button type="button" disabled={busy} onClick={onClose}>취소</button></div>
    </form>
  )
}
