'use client'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { errorText } from '@/lib/errors'
import { DOCS, TERMS_DATE } from '@/lib/legal'
import { createClient } from '@/lib/supabase/client'

type Way = 'solo' | 'duo'
const NONE = { age: false, terms: false, privacy: false, location: false, marketing: false }
const ROWS = [['age', '만 14세 이상이에요', true, ''], ['terms', '이용약관', true, 'terms'], ['privacy', '개인정보 수집·이용', true, 'privacy'], ['location', '위치정보 이용', false, 'location'], ['marketing', '새 기능과 이벤트 소식 받기', false, '']] as const
export function Join({ next, invited, again }: { next: string; invited: boolean; again: Way | null }) {
  const db = useMemo(() => createClient(), []), router = useRouter()
  const [way, setWay] = useState<Way | null>(again ?? (invited ? 'duo' : null)), [ok, setOk] = useState(NONE), [err, setErr] = useState(''), [busy, start] = useTransition()
  const all = Object.values(ok).every(Boolean)
  if (!way) return (
    <>
      <div style={{ textAlign: 'center' }}><img src="/logo.webp" alt="Ourly" width={210} height={108} /><h1 style={{ marginTop: 10 }}>어떤 방식으로 시작할까요?</h1><p className="s">나중에 언제든 바꿀 수 있어요.</p></div>
      <button type="button" className="way" onClick={() => setWay('solo')}><b>혼자 시작하기</b><span>데이트 장소를 찾고 저장하고, 다른 사람들의 후기를 구경하고 남겨 보세요.</span><i>연결 없이 바로 사용</i></button>
      <button type="button" className="way main" onClick={() => setWay('duo')}><b>우리로 시작하기</b><span>연인과 연결하고 디데이, 사진, 버킷리스트를 둘이 함께 채워 보세요.</span><i>상대방 초대 필요</i></button>
      <p className="s" style={{ textAlign: 'center' }}>혼자 시작해도 나중에 상대방과 연결할 수 있어요.</p>
    </>)
  const send = () => {
    if (!ok.age) { setErr('만 14세 이상만 가입할 수 있어요.'); return }
    if (!ok.terms || !ok.privacy) { setErr('필수 항목에 동의해주세요.'); return }
    start(async () => {
      const { error } = await db.rpc('agree', { way, version: TERMS_DATE, age_ok: ok.age, terms: ok.terms, privacy: ok.privacy, location: ok.location, marketing: ok.marketing })
      if (error) { setErr(errorText(error)); return }
      router.replace(next); router.refresh()
    })
  }
  return (
    <>
      <div><h1>{again ? '약관을 확인해주세요' : '시작하기 전에 확인해주세요'}</h1><p className="s">{again ? '약관이 새로 생겼거나 바뀌었어요. 쌓아온 기록은 그대로예요.' : '필수 항목에 동의하면 시작할 수 있어요.'}</p></div>
      <form className="card" onSubmit={e => { e.preventDefault(); send() }}>
        <label className="check every"><input type="checkbox" checked={all} onChange={e => { setErr(''); const v = e.target.checked; setOk({ age: v, terms: v, privacy: v, location: v, marketing: v }) }} /><b>모두 동의</b></label>
        {ROWS.map(([k, name, must, doc]) => <div key={k} className="term"><label className="check"><input type="checkbox" checked={ok[k]} onChange={e => { setErr(''); setOk({ ...ok, [k]: e.target.checked }) }} /><span>{name} <span className="s">{must ? '(필수)' : '(선택)'}</span></span></label>
          {doc && <details><summary>내용 보기</summary><p>{DOCS[doc].short}</p><a href={`/legal/${doc}`} target="_blank" rel="noopener">전체 내용 열기</a></details>}</div>)}
        <p className="s">선택 항목은 동의하지 않아도 가입할 수 있어요. 위치에 동의하지 않으면 내 위치 보기와 방문 인증만 쓸 수 없어요.</p>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '동의하고 시작하기'}</button>{!invited && !again && <button type="button" onClick={() => { setWay(null); setErr('') }}>뒤로</button>}</div>
      </form>
    </>
  )
}
