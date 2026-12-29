'use client'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { kindsChanged } from '@/app/admin/actions'
import { errorText } from '@/lib/errors'
import { ICONS, KIND_COLORS, tone, type Kind } from '@/lib/kinds'
import { createClient } from '@/lib/supabase/client'
import { CatIcon } from './CatIcon'
import { useKinds } from './Kinds'

type Draft = Omit<Kind, 'key' | 'sort'> & { key: string | null }
/** 운영자: 장소 카테고리를 더하고, 고치고, 순서를 바꾼다. */
export function KindEditor() {
  const { all } = useKinds(), db = useMemo(() => createClient(), []), router = useRouter(), [d, setD] = useState<Draft | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [asking, ask] = useState(false), [busy, start] = useTransition()
  const run = (name: string, args: object, text: string) => start(async () => {
    const { error } = await db.rpc(name, args)
    if (error) { setErr(errorText(error)); return }
    await kindsChanged(); router.refresh(); setErr(''); setSay(text); setD(null); ask(false)
  })
  const move = (i: number, by: number) => { const keys = all.map(k => k.key); [keys[i], keys[i + by]] = [keys[i + by], keys[i]]; run('sort_kinds', { keys }, '순서를 바꿨어요.') }
  const open = (k: Draft) => { setD(k); setSay(''); setErr(''); ask(false); scrollTo(0, 0) }
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {d ? <form className="card" onSubmit={e => { e.preventDefault(); run('save_kind', { k: d.key, label: d.label, color: d.color, icon: d.icon, timed: d.timed, shown: d.shown }, d.key ? '카테고리를 고쳤어요.' : '카테고리를 추가했어요.') }}>
        <div className="row"><span className="kd" style={tone(d.color)}><CatIcon icon={d.icon} /></span><h2>{d.label.trim() || '새 카테고리'}</h2></div>
        <label>이름<input value={d.label} maxLength={8} required onChange={e => setD({ ...d, label: e.target.value })} placeholder="예: 쇼핑" /></label>
        <b>색</b><div className="row" role="group" aria-label="색">{KIND_COLORS.map((c, i) => <button key={c} type="button" className="sw" aria-label={`색 ${i + 1}`} aria-pressed={d.color === c} style={{ background: c }} onClick={() => setD({ ...d, color: c })} />)}</div>
        <b>그림</b><div className="row" role="group" aria-label="그림">{Object.entries(ICONS).map(([k, [name]]) => <button key={k} type="button" className="kd" aria-label={name} title={name} aria-pressed={d.icon === k} onClick={() => setD({ ...d, icon: k })}><CatIcon icon={k} /></button>)}</div>
        <label className="check"><input type="checkbox" checked={d.shown} onChange={e => setD({ ...d, shown: e.target.checked })} /><span>고를 수 있게 보이기<br /><span className="s">끄면 새로 고를 수 없고, 이미 등록한 장소는 그대로예요.</span></span></label>
        <label className="check"><input type="checkbox" checked={d.timed} onChange={e => setD({ ...d, timed: e.target.checked })} /><span>기간이 있는 종류<br /><span className="s">팝업처럼 끝나는 날을 꼭 적게 해요. 끝나면 지도에서 빠져요.</span></span></label>
        <div className="row"><button className="go" disabled={busy || !d.label.trim()}>{busy ? '잠시만요…' : '저장'}</button><button type="button" onClick={() => setD(null)}>취소</button>{d.key && (asking ? <button type="button" disabled={busy} onClick={() => run('delete_kind', { k: d.key }, '카테고리를 지웠어요.')}>정말 지우기</button> : <button type="button" onClick={() => ask(true)}>지우기</button>)}</div>
        {d.key && <p className="s">이름을 바꾸면 이미 등록한 장소에도 새 이름이 보여요. 장소가 하나라도 있으면 지울 수 없으니 숨기기를 써주세요.</p>}</form>
        : <><section className="card"><h2>장소 카테고리 {all.length}개</h2><ul className="list">{all.map((k, i) => <li key={k.key} style={{ opacity: k.shown ? 1 : .6 }}><span className="kd" style={tone(k.color)}><CatIcon icon={k.icon} /></span><span className="x"><b>{k.label}</b>{!k.shown && <> <span className="tag">숨김</span></>}{k.timed && <> <span className="tag">기간</span></>}</span>
          <button type="button" className="ud" aria-label={`${k.label} 위로`} disabled={busy || !i} onClick={() => move(i, -1)}>↑</button><button type="button" className="ud" aria-label={`${k.label} 아래로`} disabled={busy || i === all.length - 1} onClick={() => move(i, 1)}>↓</button><button type="button" disabled={busy} onClick={() => open(k)}>고치기</button></li>)}</ul></section>
          <button type="button" className="go" onClick={() => open({ key: null, label: '', color: KIND_COLORS[2], icon: 'star', timed: false, shown: true })}>+ 카테고리 추가</button>
          <p className="s">홈, 지도, 장소 추가, 데이트 뽑기에 이 순서대로 보여요. 장소 하나의 카테고리는 지도에서 그 장소를 열고 바꿀 수 있어요.</p></>}
    </>
  )
}
