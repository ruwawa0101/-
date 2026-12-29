import type { SupabaseClient } from '@supabase/supabase-js'

export const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
export const b64 = (b: ArrayBuffer | null) => b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : ''
/** 이 휴대폰에서 켜둔 알림. 없으면 null */
export const current = async () => 'serviceWorker' in navigator ? await (await navigator.serviceWorker.getRegistration('/'))?.pushManager?.getSubscription() ?? null : null
/** 이 휴대폰의 알림을 끈다. 로그아웃할 때도 써서 다음 사람에게 내 소식이 가지 않게 한다. */
export async function turnOff(db: SupabaseClient) {
  const s = await current()
  if (s) { await db.rpc('drop_push', { endpoint: s.endpoint }); await s.unsubscribe() }
}
