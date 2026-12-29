// 휴대폰 알림만 맡는다. 화면이나 기록을 저장해두지 않는다.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('push', e => {
  let d = {}
  try { d = e.data.json() } catch { /* 내용이 없어도 알림은 띄운다 */ }
  e.waitUntil(self.registration.showNotification('Ourly', { body: d.body || '새 소식이 있어요', icon: '/icon-192.png', badge: '/icon-192.png', data: { url: typeof d.url === 'string' && /^\/(?!\/)/.test(d.url) ? d.url : '/alerts' } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL(e.notification.data.url, self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    for (const c of list) try { await c.focus(); await c.navigate(url); return } catch { /* 다음 창에서 해본다 */ }
    await self.clients.openWindow(url)
  }))
})
