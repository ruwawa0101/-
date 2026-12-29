'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

export type Again = { nickname: string; until: string; state: 'none' | 'asked' | 'got' }
/** 끊은 지 30일 안에 둘 다 동의하면 다시 연결한다. */
export function Rejoin({ r }: { r: Again }) {
  const router = useRouter(), [err, setErr] = useState(''), [sure, setSure] = useState(false), [busy, start] = useTransition()
  const run = (name: string, args: object = {}) => start(async () => { const { error } = await createClient().rpc(name, args); if (error) setErr(errorText(error)); else { setErr(''); setSure(false); router.refresh() } })
  return (
    <section className="card" aria-label="다시 연결하기"><h2>다시 연결하기</h2>{err && <p className="err" role="alert">{err}</p>}
      {r.state === 'got' ? <><p>{r.nickname}님이 다시 연결하자고 했어요. 동의하면 버킷리스트, 기념일 같은 둘의 기록이 돌아와요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => run('answer_rejoin', { agree: true })}>다시 연결하기</button><button type="button" disabled={busy} onClick={() => run('answer_rejoin', { agree: false })}>거절하기</button></div><p className="s">거절해도 상대방에게 따로 알리지 않고, 상대방은 다시 요청할 수 없어요.</p></>
        : r.state === 'asked' ? <><p>{r.nickname}님의 동의를 기다리고 있어요. {korean(r.until)}까지 동의하면 다시 연결돼요.</p><button type="button" disabled={busy} onClick={() => run('answer_rejoin', { agree: false })}>요청 취소</button></>
        : sure ? <><p>{r.nickname}님에게 다시 연결하자고 요청할까요?</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => run('ask_rejoin')}>요청 보내기</button><button type="button" onClick={() => setSure(false)}>취소</button></div></>
        : <><p className="s">{r.nickname}님과 끊은 연결을 {korean(r.until)}까지 되돌릴 수 있어요. 둘 다 동의해야 하고, 공개했던 글은 비공개로 남아요.</p><button type="button" onClick={() => setSure(true)}>다시 연결 요청하기</button></>}
    </section>
  )
}
