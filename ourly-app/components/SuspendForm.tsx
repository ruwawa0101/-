'use client'
import { useState } from 'react'

export function SuspendForm({ busy, onSend, onClose }: { busy: boolean; onSend: (days: number | null, reason: string) => void; onClose: () => void }) {
  const [days, setDays] = useState('7'), [reason, setReason] = useState('')
  return (
    <form className="stack note" onSubmit={e => { e.preventDefault(); onSend(days ? +days : null, reason) }}><label>정지 기간<select value={days} onChange={e => setDays(e.target.value)}><option value="1">1일</option><option value="7">7일</option><option value="30">30일</option><option value="">풀어줄 때까지</option></select></label>
      <label>이유<input value={reason} maxLength={200} required onChange={e => setReason(e.target.value)} placeholder="예: 광고 글을 여러 번 올렸어요" /></label><p className="s">이유는 회원의 알림에 보여요. 공개 활동만 막히고, 우리끼리 쓰는 기록은 그대로 쓸 수 있어요.</p>
      <div className="row"><button className="go" disabled={busy}>정지하기</button><button type="button" onClick={onClose}>취소</button></div></form>
  )
}
