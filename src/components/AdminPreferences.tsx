import { useEffect, useState } from 'react'
import { Monitor, Moon, PanelBottom, PanelTop, Sun } from 'lucide-react'

export type TabPosition = 'top' | 'bottom'
export type AdminTheme = 'light' | 'dark' | 'auto'

export function useAdminPreferences() {
  const [position, setPosition] = useState<TabPosition>('top')
  const [theme, setTheme] = useState<AdminTheme>('auto')
  const [systemDark, setSystemDark] = useState(false)
  useEffect(() => {
    const savedPosition = localStorage.getItem('gather-mobile-tab-position')
    const savedTheme = localStorage.getItem('gather-admin-theme')
    if (savedPosition === 'top' || savedPosition === 'bottom') setPosition(savedPosition)
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'auto') setTheme(savedTheme)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  function changePosition(value: TabPosition) {
    setPosition(value)
    localStorage.setItem('gather-mobile-tab-position', value)
  }
  function changeTheme(value: AdminTheme) {
    setTheme(value)
    localStorage.setItem('gather-admin-theme', value)
  }
  const resolved = theme === 'auto' ? (systemDark ? 'dark' : 'light') : theme
  return { position, theme, resolved, changePosition, changeTheme }
}

export function AdminPreferenceSettings({ position, theme, onPosition, onTheme }: {
  position: TabPosition; theme: AdminTheme
  onPosition: (position: TabPosition) => void; onTheme: (theme: AdminTheme) => void
}) {
  const choice = (selected: boolean) => `inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${selected ? 'border-[#9d1a27] text-[#9d1a27]' : 'border-[#e6dce0]'}`
  return <section className="space-y-5 rounded-2xl border border-[#ede6e7] p-5">
    <div><h3 className="font-semibold">Apparence et navigation</h3><p className="mt-1 text-xs text-[#7b6e71]">Préférences enregistrées sur cet appareil.</p></div>
    <fieldset><legend className="mb-2 text-sm font-medium">Thème</legend><div className="flex flex-wrap gap-2">
      {([[Sun, 'Clair', 'light'], [Moon, 'Sombre', 'dark'], [Monitor, 'Système', 'auto']] as const).map(([Icon, label, value]) =>
        <button key={value} type="button" aria-pressed={theme === value} onClick={() => onTheme(value)} className={choice(theme === value)}><Icon size={17}/>{label}</button>)}
    </div></fieldset>
    <fieldset><legend className="mb-2 text-sm font-medium">Barre mobile</legend><div className="flex flex-wrap gap-2">
      {([[PanelTop, 'En haut', 'top'], [PanelBottom, 'En bas', 'bottom']] as const).map(([Icon, label, value]) =>
        <button key={value} type="button" aria-pressed={position === value} onClick={() => onPosition(value)} className={choice(position === value)}><Icon size={17}/>{label}</button>)}
    </div></fieldset>
  </section>
}

export function AdminThemeButton({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  return <button type="button" onClick={onToggle} aria-label={dark ? 'Passer au thème clair' : 'Passer au thème sombre'}
    title={dark ? 'Thème clair' : 'Thème sombre'} className="rounded-xl border border-[#e9dfe1] bg-white p-2.5 text-[#9d1a27]">
    {dark ? <Sun size={18}/> : <Moon size={18}/>}
  </button>
}
