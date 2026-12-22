import type { BrowserNotificationControls } from '../lib/browser-notifications'

export function BrowserNotificationSettings({ controls }: { controls: BrowserNotificationControls }) {
  return <section className="rounded-xl border border-[#ede6e7] p-4">
    <h3 className="font-semibold">Notifications du navigateur</h3>
    <p className="mt-1 text-sm text-[#7b6e71]">Recevez les nouvelles confirmations et arrivées pendant que le tableau de bord reste ouvert.</p>
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" onClick={() => void (controls.enabled ? controls.disable() : controls.enable())}
        className="rounded-lg bg-[#9d1a27] px-4 py-2 text-sm font-semibold text-white">
        {controls.enabled ? 'Désactiver les alertes' : 'Activer les alertes'}
      </button>
      {controls.enabled && <button type="button" onClick={() => void controls.test()} className="rounded-lg border border-[#e5dadd] px-4 py-2 text-sm">Envoyer un test</button>}
    </div>
    {controls.permission === 'denied' && <p className="mt-2 text-sm text-rose-700">Permission bloquée. Modifiez les autorisations de ce site dans votre navigateur.</p>}
    {controls.message && <p role="status" className="mt-2 text-sm">{controls.message}</p>}
  </section>
}
