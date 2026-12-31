'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { HomeHelp, phoneOf, PushFix } from './PushHelp'
import Link from 'next/link'
import { errorText } from '@/lib/errors'
import { b64, bytes, current, turnOff } from '@/lib/push'
import { createClient } from '@/lib/supabase/client'
import { Many } from './Choose'

type Prefs = { us: boolean; social: boolean; days: boolean; news: boolean; quiet: boolean; admin?: boolean; days_at?: number[] }
type Key = 'us' | 'social' | 'days' | 'news' | 'quiet' | 'admin'
const WHEN = [[7, '7일 전'], [3, '3일 전'], [1, '하루 전'], [0, '당일']] as const
const NAMES: [Key, string, string][] = [['us', '상대방 소식', '새 사진, 일정, 버킷, 승인 요청'], ['social', '다른 회원 소식', '좋아요, 댓글, 팔로우, 문의, 점령'], ['days', '일정과 다가오는 날', '데이트 일정 알림은 정한 때에, 기념일·생일·코스·팝업은 아침 9시에 와요'], ['news', '공지와 등급', '공지, 요청 답변, 등급, 체험권'], ['quiet', '내용 숨기기', "잠금화면에 '새 소식이 있어요'라고만 보여요"]]
const ADMIN: (typeof NAMES)[number] = ['admin', '운영자 알림', '새 회원, 새 커플, 신고, 요청, 오류, 저장 공간. 운영자에게만 보여요']
/** 앱을 꺼도 오는 알림. 휴대폰마다 따로 켠다. */
export function PushBox({ first, ready, admin = false }: { first: Prefs; ready: string | null; admin?: boolean }) {
  const db = useMemo(() => createClient(), []), [state, setState] = useState<'load' | 'off' | 'on' | 'denied' | 'ios' | 'none'>('load'), [prefs, setPrefs] = useState(first), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  useEffect(() => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) { setState(ios ? 'ios' : 'none'); return }
    if (Notification.permission === 'denied') { setState('denied'); return }
    // 휴대폰에 남은 알림이 지금 서버의 것인지 확인한다. 서버를 옮기면 예전 것은 알림이 오지 않아서 다시 켜야 한다.
    const check = async () => {
      const s = await current()
      if (!s || Notification.permission !== 'granted') return 'off'
      const key = b64(s.options?.applicationServerKey ?? null)
      if (ready && key && key !== ready) { await s.unsubscribe(); setSay('알림 서버가 바뀌었어요. 알림을 한 번만 다시 켜주세요.'); return 'off' }
      if (ready) await db.rpc('save_push', { endpoint: s.endpoint, p256dh: b64(s.getKey('p256dh')), auth: b64(s.getKey('auth')) })
      return 'on'
    }
    check().then(setState, () => setState('off'))
  }, [db, ready])
  const on = () => start(async () => {
    setErr(''); setSay('')
    try {
      if (await Notification.requestPermission() !== 'granted') { setState(Notification.permission === 'denied' ? 'denied' : 'off'); return }
      await navigator.serviceWorker.register('/sw.js')
      const reg = await navigator.serviceWorker.ready, key = bytes(ready!), old = await reg.pushManager.getSubscription()
      if (old && b64(old.options.applicationServerKey) !== ready) await old.unsubscribe()
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }), { error } = await db.rpc('save_push', { endpoint: s.endpoint, p256dh: b64(s.getKey('p256dh')), auth: b64(s.getKey('auth')) })
      if (error) { await s.unsubscribe(); setErr(errorText(error)); return }
      setState('on'); setSay('알림을 켰어요. 아래에서 시험 알림을 받아보세요.')
    } catch { setErr('알림을 켜지 못했어요. 인터넷 연결을 확인하고 다시 해주세요.') }
  })
  const off = () => start(async () => { setErr(''); try { await turnOff(db); setState('off'); setSay('이 휴대폰의 알림을 껐어요.') } catch { setErr('알림을 끄지 못했어요. 다시 해주세요.') } })
  const test = () => start(async () => { const { data, error } = await db.rpc('try_push'); if (error) setErr(errorText(error)); else { setErr(''); setSay(data ? '보냈어요! 앱을 끄고 잠시 기다려보세요.' : '알림 서버가 아직 준비되지 않았어요. 운영자에게 알려주세요.') } })
  const flip = (k: Key) => { const v = !prefs[k]; setPrefs({ ...prefs, [k]: v }); start(async () => { const { error } = await db.rpc('set_push', { name: k, on_: v }); if (error) { setPrefs(p => ({ ...p, [k]: !v })); setErr(errorText(error)) } }) }
  const at = prefs.days_at ?? [7, 1, 0]
  const when = (n: number) => { const v = at.includes(n) ? at.filter(x => x !== n) : [...at, n]; if (!v.length) { setErr('하나는 골라주세요. 받지 않으려면 위의 스위치를 꺼주세요.'); return } setErr(''); setPrefs({ ...prefs, days_at: v }); start(async () => { const { error } = await db.rpc('set_days_at', { at: v }); if (error) { setPrefs(p => ({ ...p, days_at: at })); setErr(errorText(error)) } }) }
  return (
    <section className="card" id="push" style={{ scrollMarginTop: 16 }}><h2>휴대폰 알림</h2>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {state === 'load' ? <p className="s">확인하는 중이에요…</p> : state === 'ios' ? <><p>아이폰은 <b>바탕화면에 저장한 앱</b>에서만 알림을 켤 수 있어요.</p><HomeHelp phone="ios" /><p>그다음 <b>마이 → 알림</b>으로 다시 와서 켜면 돼요.</p><p className="s">iOS 16.4 이상이어야 해요.</p></>
        : state === 'none' ? <p className="s">이 브라우저는 알림을 받을 수 없어요. 크롬이나 삼성 인터넷에서 열어주세요.</p>
        : state === 'denied' ? <><p><b>알림이 막혀 있어요.</b> 아래처럼 허용한 뒤 앱을 다시 열어주세요.</p><PushFix phone={phoneOf()} /></>
        : !ready && admin ? <><p>알림 서버가 아직 꺼져 있어요. <b>운영자 화면 → 휴대폰 알림</b>에서 &lsquo;휴대폰 알림 준비하기&rsquo;를 한 번 누르면 모든 회원이 켤 수 있어요.</p><Link className="btn go" href="/admin?tab=push">운영자 화면 열기</Link></>
        : !ready ? <p className="s">알림을 준비하고 있어요. 준비되면 여기에서 켤 수 있어요.</p>
        : state === 'off' ? <><p className="s">켜두면 앱을 꺼도 새 소식이 와요. 휴대폰마다 한 번씩 켜주세요.</p><button type="button" className="go" disabled={busy} onClick={on}>{busy ? '잠시만요…' : '알림 켜기'}</button></>
        : <><div className="row"><button type="button" disabled={busy} onClick={test}>시험 알림 받기</button><button type="button" disabled={busy} onClick={off}>이 휴대폰 알림 끄기</button></div>
          <ul className="list">{(admin && prefs.admin !== undefined ? [ADMIN, ...NAMES] : NAMES).map(([k, n, d]) => <li key={k}><span className="x"><b>{n}</b><br /><span className="s">{d}</span></span><button type="button" className="onoff" role="switch" aria-checked={prefs[k]} aria-label={n} disabled={busy} onClick={() => flip(k)}><i /></button></li>)}</ul>{prefs.days && <div className="stack" style={{ gap: 8 }}><b>기념일은 언제 알려드릴까요?</b><Many label="기념일 알림 시점" value={at} disabled={busy} list={WHEN as readonly (readonly [number, string])[]} onPick={v => when(v.find(n => !at.includes(n)) ?? at.find(n => !v.includes(n))!)} /></div>}</>}
      {(state === 'on' || state === 'off') && <details className="pushfix"><summary>알림이 안 와요</summary><PushFix phone={phoneOf()} /></details>}
    </section>
  )
}
