import { useEffect, useState } from 'react'
import type { TabPosition } from './AdminPreferences'
import {
  Bell, CalendarDays, Heart, LayoutDashboard, LogOut, MailPlus, MoreHorizontal,
  PanelLeftClose, PanelLeftOpen, ScanLine, Settings, UsersRound, X,
} from 'lucide-react'

type EventOption = { id: string; name: string }

export function AdminNavigation({ collapsed, onCollapse, position, active, isAdmin, unread, events, eventId,
  onEvent, user, onLogout, onNavigate }: {
  collapsed: boolean
  onCollapse: () => void
  position: TabPosition
  active: string
  isAdmin: boolean
  unread: number
  events: EventOption[]
  eventId: string
  onEvent: (id: string) => void
  user: { name: string; email: string }
  onLogout: () => void
  onNavigate: (label: string) => void
}) {
  const [more, setMore] = useState(false)
  const primary = [
    [LayoutDashboard, 'Vue générale'], [CalendarDays, 'Événements'],
    [MailPlus, 'Invitations'], [UsersRound, 'Invités'],
  ] as const
  const secondary = [
    [Bell, 'Notifications'], [ScanLine, 'Check-in'], [Settings, 'Paramètres'],
    ...(isAdmin ? [[UsersRound, 'Organisateurs'] as const] : []),
  ] as const
  const all = [...primary, ...secondary]
  function go(label: string) { setMore(false); onNavigate(label) }
  useEffect(() => {
    if (!more) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setMore(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [more])

  const mobileTabs = <nav aria-label="Navigation mobile" className={position === 'bottom'
    ? 'fixed inset-x-0 bottom-0 z-40 border-t border-[#eadfe1] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_#4a101815] md:hidden'
    : 'border-t border-[#eadfe1]'}>
    <div className="grid grid-cols-5">
      {primary.map(([Icon, label]) => <button key={label} type="button" onClick={() => go(label)}
        aria-label={label} title={label} aria-current={active === label ? 'page' : undefined}
        className={`flex min-h-12 items-center justify-center py-2 ${active === label ? 'text-[#9d1a27]' : 'text-[#77666b]'}`}>
        <Icon size={21}/>
      </button>)}
      <button type="button" onClick={() => setMore(true)} aria-label="Autres rubriques" title="Autres rubriques" aria-expanded={more}
        className={`relative flex min-h-12 items-center justify-center py-2 ${secondary.some(([, label]) => label === active) ? 'text-[#9d1a27]' : 'text-[#77666b]'}`}>
        <MoreHorizontal size={21}/>
        {unread > 0 && <i className="absolute right-[32%] top-2 h-2 w-2 rounded-full bg-[#9d1a27]"/>}
      </button>
    </div>
  </nav>

  return <>
    <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col overflow-y-auto bg-[#4a1018] text-white transition-[width] duration-200 md:flex ${collapsed ? 'w-[72px] p-2' : 'w-[250px] p-5'}`}>
      <div className={`mb-8 flex items-center ${collapsed ? 'flex-col gap-3' : 'justify-between gap-2'}`}>
        <a href="/admin" className="flex items-center gap-3" aria-label="Gather, accueil">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f1dfe2] text-[#7f1724]"><Heart size={20}/></span>
          {!collapsed && <span><b className="block text-lg tracking-tight">Gather</b><small className="text-[#ead0d4]">Invitation studio</small></span>}
        </a>
        <button type="button" onClick={onCollapse} title={collapsed ? 'Développer le menu' : 'Réduire le menu'}
          aria-label={collapsed ? 'Développer le menu' : 'Réduire le menu'} aria-expanded={!collapsed}
          className="rounded-lg p-2 text-[#ead0d4] hover:bg-white/10 hover:text-white">
          {collapsed ? <PanelLeftOpen size={19}/> : <PanelLeftClose size={19}/>}
        </button>
      </div>
      {!collapsed && <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#dbadb3]">Workspace</p>}
      <nav aria-label="Navigation principale" className="space-y-1">
        {all.map(([Icon, label]) => <button key={label} type="button" onClick={() => go(label)}
          title={collapsed ? label : undefined} aria-label={label} aria-current={active === label ? 'page' : undefined}
          className={`flex w-full items-center rounded-xl py-3 text-sm transition ${collapsed ? 'justify-center' : 'gap-3 px-3'} ${active === label ? 'bg-white/15 font-semibold text-white' : 'text-[#ead9dc] hover:bg-white/10 hover:text-white'}`}>
          <span className="relative"><Icon size={19}/>{label === 'Notifications' && unread > 0 && collapsed && <i className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#f1b9c3]"/>}</span>
          {!collapsed && <><span className="flex-1 text-left">{label}</span>{label === 'Notifications' && unread > 0 && <span className="rounded-full bg-[#f3dce1] px-2 py-0.5 text-xs text-[#7f1724]">{unread}</span>}</>}
        </button>)}
      </nav>
      {!collapsed && <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-3">
        <label className="text-[10px] font-bold uppercase tracking-[.16em] text-[#dbadb3]">Événement actif
          <select value={eventId} onChange={(e) => onEvent(e.target.value)} className="mt-2 w-full bg-transparent px-1 py-2 text-sm font-semibold text-white">
            <option className="text-black" value="">Sélectionner</option>
            {events.map((event) => <option className="text-black" key={event.id} value={event.id}>{event.name}</option>)}
          </select>
        </label>
      </div>}
      <div className="mt-auto border-t border-white/10 pt-3">
        {!collapsed && <div className="mb-2 px-2"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-[#dbadb3]">{user.email}</p></div>}
        <button type="button" onClick={onLogout} title="Se déconnecter" aria-label="Se déconnecter" className={`flex w-full items-center rounded-lg py-2 text-xs text-[#ead9dc] hover:bg-white/10 ${collapsed ? 'justify-center' : 'gap-2 px-2'}`}>
          <LogOut size={18}/>{!collapsed && 'Se déconnecter'}
        </button>
      </div>
    </aside>
    <header className="sticky top-0 z-40 bg-white shadow-sm md:hidden">
      <button type="button" onClick={() => go('Vue générale')} className="flex items-center gap-2 px-4 py-2" aria-label="Gather, accueil">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#4a1018] text-white"><Heart size={18}/></span>
        <span className="font-semibold">Gather</span>
      </button>
      {position === 'top' && mobileTabs}
    </header>
    {position === 'bottom' && mobileTabs}
    {more && <div className={`fixed inset-0 z-50 flex bg-black/40 md:hidden ${position === 'top' ? 'items-start' : 'items-end'}`} onMouseDown={(e) => { if (e.target === e.currentTarget) setMore(false) }}>
      <section role="dialog" aria-modal="true" aria-label="Autres rubriques" className={`w-full bg-white p-5 text-[#34272a] ${position === 'top' ? 'rounded-b-2xl' : 'rounded-t-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom))]'}`}>
        <header className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Autres rubriques</h2><button type="button" aria-label="Fermer" onClick={() => setMore(false)}><X size={20}/></button></header>
        {secondary.map(([Icon, label]) => <button type="button" key={label} onClick={() => go(label)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-[#faf4f5]">
          <Icon size={19} className="text-[#9d1a27]"/>{label}{label === 'Notifications' && unread > 0 && <span className="ml-auto">{unread}</span>}
        </button>)}
        <button type="button" onClick={() => { setMore(false); onLogout() }} className="mt-2 flex w-full items-center gap-3 border-t border-[#eadfe1] px-3 py-3 text-sm"><LogOut size={19}/> Se déconnecter</button>
      </section>
    </div>}
  </>
}
