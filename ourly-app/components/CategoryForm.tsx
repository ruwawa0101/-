'use client'
import { useMemo, useState, useTransition } from 'react'
import type { Category, Item } from '@/lib/bucket'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

type Props = { now?: Category; items?: Item[]; linked: boolean; onDone: (text: string, id: string, name: string) => void; onCancel: () => void }

/** 버킷 카테고리를 만들고 고친다. */
export function CategoryForm({ now, items = [], linked, onDone, onCancel }: Props) {
  const db = useMemo(() => createClient(), []), before = now ? [...now.places, ...now.todos] : []
  const [name, setName] = useState(now?.name ?? ''), [on, setOn] = useState<string[]>(before)
  const [err, setErr] = useState(''), [sure, setSure] = useState(false), [busy, start] = useTransition()
  const run = (f: () => PromiseLike<{ data: unknown; error: { message: string } | null }>, text: string, gone = false) => start(async () => {
    const { data, error } = await f()
    if (error) { setErr(errorText(error)); return }
    onDone(text, gone ? '' : now?.id ?? String(data), name.trim())
  })
  const save = () => {
    if (!name.trim()) { setErr('이름을 적어주세요.'); return }
    run(async () => {
      const made = await db.rpc('save_bucket_category', { title: name, category: now?.id ?? null })
      if (made.error || !items.length || (on.length === before.length && on.every(x => before.includes(x)))) return made
      // 목록에 안 보이는 것(끝난 팝업)은 담긴 채로 둔다.
      const has = (key: 'row' | 'todo') => items.filter(i => i[key] && on.includes(i.id)).map(i => i.id), rest = (now?.places ?? []).filter(x => !items.some(i => i.id === x))
      const put = await db.rpc('fill_category', { category: made.data, places: [...has('row'), ...rest], todos: has('todo') })
      return put.error ? put : made
    }, now ? '카테고리를 고쳤어요.' : '카테고리를 만들었어요.')
  }
  return (
    <form className="card" aria-label={now ? '카테고리 고치기' : '새 카테고리'} onSubmit={e => { e.preventDefault(); save() }}>
      <h2>{now ? '카테고리 고치기' : '새 카테고리'}</h2>
      <label>이름<input value={name} maxLength={12} autoComplete="off" onChange={e => setName(e.target.value)} placeholder="예: 봄에 가기, 기념일" /></label>
      {items.length > 0 && <fieldset className="checks"><legend>담을 것</legend>{items.map(i => <label key={i.id} className="check"><input type="checkbox" checked={on.includes(i.id)} onChange={e => setOn(e.target.checked ? [...on, i.id] : on.filter(x => x !== i.id))} /><span>{i.name}{i.spot && <span className="s"> ({i.spot})</span>}</span></label>)}</fieldset>}
      <p className="s">{linked && !now?.personal ? '우리 둘만' : '나만'} 볼 수 있어요.{items.length > 0 && ' 다른 카테고리에 있던 것을 고르면 여기로 옮겨져요.'}</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : now ? '저장' : '만들기'}</button><button type="button" onClick={onCancel}>취소</button></div>
      {now && (sure ? <><p className="s">카테고리만 지워져요. 안에 담은 것은 '카테고리 없음'에 그대로 남아요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => run(() => db.rpc('delete_bucket_category', { category: now.id }), '카테고리를 삭제했어요.', true)}>삭제하기</button><button type="button" onClick={() => setSure(false)}>그대로 두기</button></div></>
        : <div className="row">{now.personal && linked && <button type="button" disabled={busy} onClick={() => run(() => db.rpc('share_bucket_category', { category: now.id }), '이제 둘이 함께 쓸 수 있어요.')}>둘이 쓰기로 바꾸기</button>}<button type="button" onClick={() => setSure(true)}>카테고리 삭제</button></div>)}
    </form>
  )
}
