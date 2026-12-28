'use client'
import { useMemo, useState, useTransition } from 'react'
import type { Category } from '@/lib/bucket'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

type Item = { id: string; name: string }
type Props = { now?: Category; places: Item[]; picked?: string[]; linked: boolean; onDone: (text: string, id: string) => void; onCancel: () => void }

/** 버킷 카테고리를 만들고 고친다. */
export function CategoryForm({ now, places, picked = [], linked, onDone, onCancel }: Props) {
  const db = useMemo(() => createClient(), []), before = now?.places ?? []
  const [name, setName] = useState(now?.name ?? ''), [on, setOn] = useState<string[]>(now ? before : picked)
  const [err, setErr] = useState(''), [sure, setSure] = useState(false), [busy, start] = useTransition()
  const run = (f: () => PromiseLike<{ data: unknown; error: { message: string } | null }>, text: string, gone = false) => start(async () => {
    const { data, error } = await f()
    if (error) { setErr(errorText(error)); return }
    onDone(text, gone ? '' : now?.id ?? String(data))
  })
  const save = () => {
    if (!name.trim()) { setErr('이름을 적어주세요.'); return }
    run(() => db.rpc('save_bucket_category', { title: name, added: on.filter(x => !before.includes(x)), removed: before.filter(x => !on.includes(x)), category: now?.id ?? null }), now ? '카테고리를 고쳤어요.' : '카테고리를 만들었어요.')
  }
  return (
    <form className="card" aria-label={now ? '카테고리 고치기' : '새 카테고리'} onSubmit={e => { e.preventDefault(); save() }}>
      <h2>{now ? '카테고리 고치기' : '새 카테고리'}</h2>
      <label>이름<input value={name} maxLength={12} autoFocus autoComplete="off" onChange={e => setName(e.target.value)} placeholder="예: 봄에 가기, 기념일" /></label>
      {places.length > 0 && <fieldset className="checks"><legend>담을 장소</legend>{places.map(p => <label key={p.id} className="check"><input type="checkbox" checked={on.includes(p.id)} onChange={e => setOn(e.target.checked ? [...on, p.id] : on.filter(x => x !== p.id))} />{p.name}</label>)}</fieldset>}
      <p className="s">{linked && !now?.personal ? '우리 둘만' : '나만'} 볼 수 있어요. 한 장소를 여러 카테고리에 담아도 돼요.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : now ? '저장' : '만들기'}</button><button type="button" onClick={onCancel}>취소</button></div>
      {now && (sure ? <><p className="s">카테고리만 지워지고 장소와 후기는 남아요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => run(() => db.rpc('delete_bucket_category', { category: now.id }), '카테고리를 삭제했어요.', true)}>삭제하기</button><button type="button" onClick={() => setSure(false)}>그대로 두기</button></div></>
        : <div className="row">{now.personal && linked && <button type="button" disabled={busy} onClick={() => run(() => db.rpc('share_bucket_category', { category: now.id }), '이제 둘이 함께 쓸 수 있어요.')}>둘이 쓰기로 바꾸기</button>}<button type="button" onClick={() => setSure(true)}>카테고리 삭제</button></div>)}
    </form>
  )
}
