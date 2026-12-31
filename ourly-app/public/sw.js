// 휴대폰 알림과, 인터넷이 없을 때 보여줄 화면을 맡는다. 앱 화면은 저장하지 않고, 가까운 일정과 표만 lib/offline.ts가 따로 담는다.
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open('ourly-off').then(c => c.add(new Request('/offline.html', { cache: 'reload' }))).catch(() => {})) })
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(fetch(e.request).catch(async () => (await caches.match('/offline.html')) || Response.error()))
})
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
