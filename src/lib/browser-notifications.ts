import { useEffect, useRef, useState } from 'react'

type Activity = { id: string; name: string; title: string; eventName: string }
type Permission = NotificationPermission | 'unsupported'

function browserSupported() {
  return typeof window !== 'undefined' && window.isSecureContext && 'Notification' in window
}

async function showBrowserNotification(title: string, body: string, id = String(Date.now())) {
  if (!browserSupported() || Notification.permission !== 'granted') return
  const options: NotificationOptions = { body, icon: '/gather-notification.svg', tag: 'gather-activity-' + id }
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('/notification-worker.js')
      await navigator.serviceWorker.ready
      await registration.showNotification(title, options)
      return
    } catch { /* Certains navigateurs utilisent Notification directement. */ }
  }
  new Notification(title, options)
}

export function useBrowserNotifications(email: string | undefined, activities: Activity[], ready: boolean) {
  const [permission, setPermission] = useState<Permission>('unsupported')
  const [enabled, setEnabled] = useState(false)
  const [message, setMessage] = useState('')
  const seen = useRef<Set<string> | null>(null)
  const key = email ? `gather-browser-notifications:${email}` : ''

  useEffect(() => {
    seen.current = null
    setPermission(browserSupported() ? Notification.permission : 'unsupported')
    setEnabled(Boolean(key && localStorage.getItem(key) === 'true'))
    setMessage('')
    const updatePermission = () => setPermission(browserSupported() ? Notification.permission : 'unsupported')
    window.addEventListener('focus', updatePermission)
    return () => window.removeEventListener('focus', updatePermission)
  }, [key])

  useEffect(() => {
    if (!key || !ready) return
    if (!seen.current) {
      seen.current = new Set(activities.map((item) => item.id))
      return
    }
    const fresh = activities.filter((item) => !seen.current!.has(item.id))
    for (const item of activities) seen.current.add(item.id)
    if (enabled && permission === 'granted') {
      for (const item of fresh) {
        void showBrowserNotification('Gather · ' + item.title, item.name + ' · ' + item.eventName, item.id)
          .catch(() => setMessage('Le navigateur a empêché l’affichage de la notification.'))
      }
    }
  }, [key, ready, activities, enabled, permission])

  async function enable() {
    setMessage('')
    if (!browserSupported()) {
      setPermission('unsupported')
      setMessage('Les notifications nécessitent un navigateur compatible et une connexion HTTPS ou localhost.')
      return
    }
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      setEnabled(result === 'granted')
      if (key) localStorage.setItem(key, String(result === 'granted'))
      if (result === 'denied') setMessage('Autorisez les notifications dans les paramètres du site de votre navigateur.')
      else if (result === 'granted') {
        await showBrowserNotification('Gather', 'Les notifications du navigateur sont activées.')
        setMessage('Notifications activées sur cet appareil.')
      }
    } catch { setMessage('Impossible d’afficher les notifications sur ce navigateur.') }
  }
  function disable() {
    setEnabled(false)
    if (key) localStorage.setItem(key, 'false')
    setMessage('Notifications désactivées sur cet appareil.')
  }
  async function test() {
    setMessage('')
    try { await showBrowserNotification('Gather', 'Notification de test.') }
    catch { setMessage('Impossible d’afficher la notification de test.') }
  }
  return { permission, enabled: enabled && permission === 'granted', message, enable, disable, test }
}

export type BrowserNotificationControls = ReturnType<typeof useBrowserNotifications>
