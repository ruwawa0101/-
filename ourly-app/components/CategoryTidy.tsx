'use client'
import { useMemo, useState, useTransition } from 'react'
import { MAX_CATEGORIES, type Category, type Item } from '@/lib/bucket'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { CategoryForm } from './CategoryForm'

/** 카테고리 정리: 순서, 숨기기, 이름과 담을 것 고치기. */
export function CategoryTidy({ cats, items, linked, onSaved, onClose }: { cats: Category[]; items: Item[]; linked: boolean; onSaved: () => void; onClose: () => void }) {
  const db = useMemo(() => createClient(), []), [edit, setEdit] = useState<string | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const save = (list: Category[], text: string) => start(async () => {
    const { error } = await db.rpc('arrange_categories', { ids: list.map(c => c.id), hidden: list.filter(c => c.hidden).map(c => c.id) })
    if (error) setErr(errorText(error)); else { setErr(''); setSay(text); onSaved() }
  })
  const move = (i: number, by: number) => { const l = [...cats]; [l[i], l[i + by]] = [l[i + by], l[i]]; save(l, '순서를 바꿨어요.') }
  if (edit !== null) return <CategoryForm key={edit} now={cats.find(c => c.id === edit)} items={items} linked={linked} onCancel={() => setEdit(null)} onDone={text => { setEdit(null); setSay(text); onSaved() }} />
  return (
    <>
      <div className="row sp"><h2>카테고리 정리</h2><button type="button" onClick={onClose}>완료</button></div>
      <p className="s">순서를 바꾸고, 안 볼 카테고리는 숨겨요. 숨겨도 안에 담은 것은 그대로예요.{linked && ' 함께 쓰는 카테고리는 상대방 화면에도 똑같이 바뀌어요.'}</p>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {cats.length > 0 && <section className="card"><ul className="list">{cats.map((c, i) => <li key={c.id}><button type="button" className="x nm" aria-label={`${c.name} 고치기`} onClick={() => { setSay(''); setEdit(c.id) }}><b>{c.name}</b><span className="s">{items.filter(x => x.cats.includes(c.id)).length}개{c.personal && linked && ' · 나만'}{c.hidden && ' · 숨김'} · <u>고치기</u></span></button>
        <button type="button" className="ud" aria-label={`${c.name} 위로`} disabled={busy || !i} onClick={() => move(i, -1)}>↑</button><button type="button" className="ud" aria-label={`${c.name} 아래로`} disabled={busy || i === cats.length - 1} onClick={() => move(i, 1)}>↓</button>
        <button type="button" className="onoff" role="switch" aria-checked={!c.hidden} aria-label={`${c.name} 보이기`} disabled={busy} onClick={() => save(cats.map(x => x.id === c.id ? { ...x, hidden: !x.hidden } : x), c.hidden ? `'${c.name}'을(를) 다시 보여요.` : `'${c.name}'을(를) 숨겼어요.`)}><i /></button></li>)}</ul></section>}
      {cats.length < MAX_CATEGORIES ? <button type="button" className="go" onClick={() => { setSay(''); setEdit('') }}>+ 새 카테고리</button> : <p className="s">카테고리는 {MAX_CATEGORIES}개까지 만들 수 있어요.</p>}
    </>
  )
}
