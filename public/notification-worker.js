self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const url = new URL('/admin#notifications', self.location.origin).href
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const admin = windows.find((client) => new URL(client.url).origin === self.location.origin && new URL(client.url).pathname === '/admin')
    if (admin) {
      await admin.navigate(url)
      return admin.focus()
    }
    return self.clients.openWindow(url)
  })())
})
