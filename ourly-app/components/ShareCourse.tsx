'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { State } from '@/app/actions'
import type { Course } from '@/lib/course'
import { homeOk } from '@/lib/home'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

/** 다녀온 코스를 모두에게 공개한다. 다녀온 날짜는 보이지 않는다. */
export function ShareCourse({ c, linked, busy, act }: { c: Course; linked: boolean; busy: boolean; act: (f: () => Promise<State>, then?: () => void) => void }) {
  const router = useRouter(), [memo, setMemo] = useState(c.memo), [open, setOpen] = useState(false)
  const run = (name: string, args: object, text: string) => act(async () => { const { data, error } = await createClient().rpc(name, { course: c.id, ...args }); return error ? { error: errorText(error) } : { ok: data === 'waiting' ? '대표자가 승인하면 모두에게 보여요.' : text } }, () => { setOpen(false); router.refresh() })
  if (c.can_ok) return <section className="note stack"><p>이 코스를 모두에게 공개해도 될까요?</p>{c.memo && <p className="s">“{c.memo}”</p>}<div className="row"><button type="button" className="go" disabled={busy} onClick={() => run('answer_course', { agree: true }, '모두에게 공개했어요.')}>승인</button><button type="button" disabled={busy} onClick={() => run('answer_course', { agree: false }, '공개하지 않기로 했어요.')}>거절</button></div></section>
  return (
    <section className="card" aria-label="코스 공개"><h2>코스 공개</h2>
      {c.is_public || c.waiting ? <><p>{c.hidden ? '신고로 가려진 코스예요. 운영팀이 확인하고 있어요.' : c.waiting ? '대표자 승인을 기다리고 있어요.' : '모두에게 공개 중이에요. 인기 코스에 나와요.'}</p><button type="button" disabled={busy} onClick={() => run('share_course', { on_: false }, '공개를 멈췄어요. 이제 ' + (linked ? '우리만' : '나만') + ' 볼 수 있어요.')}>공개 멈추기</button></>
        : open ? <form className="stack" onSubmit={e => { e.preventDefault(); if (homeOk(c.stops)) run('share_course', { on_: true, memo }, '모두에게 공개했어요. 인기 코스에서 볼 수 있어요.') }}><label>코스 소개 (선택)<textarea rows={3} maxLength={300} value={memo} onChange={e => setMemo(e.target.value)} placeholder="예: 비 오는 날에도 다 실내라서 좋아요" /></label><p className="s">로그인한 회원 모두가 이름, 장소, 소개를 볼 수 있어요. 다녀온 날짜는 보이지 않아요.</p><div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '공개하기'}</button><button type="button" onClick={() => setOpen(false)}>취소</button></div></form>
        : <><p className="s">다녀온 코스를 다른 회원에게 소개해보세요. 장소가 2곳 이상이고 모두 공개 장소여야 해요.</p><button type="button" onClick={() => setOpen(true)}>모두에게 공개하기</button></>}
    </section>
  )
}
