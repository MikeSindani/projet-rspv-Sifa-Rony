import { useEffect, useId, useState } from 'react'
import { X } from 'lucide-react'

type Stage = { id: string; title: string; usesTables?: boolean }
type Seat = { stageId: string; label: string }

export function StageTablesDialog({ name, stages, seats, options, onClose, onSave }: {
  name: string
  stages: Stage[]
  seats: Seat[]
  options: Seat[]
  onClose: () => void
  onSave: (seats: Seat[]) => Promise<boolean>
}) {
  const enabled = stages.filter((stage) => stage.usesTables)
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(enabled.map((stage) => [stage.id, seats.find((seat) => seat.stageId === stage.id)?.label ?? ''])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const id = useId()
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose, busy])
  async function save() {
    setBusy(true)
    setError('')
    try {
      if (await onSave(enabled.map((stage) => ({ stageId: stage.id, label: draft[stage.id] ?? '' })))) onClose()
      else setError('Impossible d’enregistrer les tables.')
    } catch {
      setError('Impossible d’enregistrer les tables.')
    } finally { setBusy(false) }
  }
  return <div className="fixed inset-0 z-[110] flex justify-end bg-black/40" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
    <section role="dialog" aria-modal="true" aria-label="Tables par cérémonie" className="h-full w-full max-w-md overflow-y-auto bg-white p-5 text-[#34272a] shadow-xl">
      <header className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-semibold text-[#9d1a27]">Invité</p><h2 className="mt-1 text-xl font-semibold">{name}</h2>
          <p className="mt-1 text-sm text-[#7b6e71]">Tables et bancs par cérémonie</p></div>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer"><X size={22}/></button>
      </header>
      <div className="mt-6 space-y-4">
        {enabled.length === 0 && <p className="rounded-xl bg-[#faf4f5] p-4 text-sm">Activez les tables dans le programme d’une cérémonie pour attribuer une place.</p>}
        {enabled.map((stage, index) => <label key={stage.id} className="block text-sm font-medium">
          {stage.title}
          <input autoFocus={index === 0} list={`${id}-${index}`} maxLength={40} value={draft[stage.id] ?? ''}
            onChange={(e) => setDraft((values) => ({ ...values, [stage.id]: e.target.value }))}
            placeholder="Ex. Table A12 ou Banc B" className="mt-1.5 w-full rounded-xl border border-[#eadfe1] p-3" />
          <datalist id={`${id}-${index}`}>
            {[...new Set(options.filter((seat) => seat.stageId === stage.id).map((seat) => seat.label))].map((label) => <option key={label} value={label}/>)}
          </datalist>
        </label>)}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
      <div className="mt-6 flex gap-3">
        <button type="button" disabled={busy} onClick={onClose} className="rounded-xl border border-[#eadfe1] px-4 py-2 text-sm">Annuler</button>
        {enabled.length > 0 && <button type="button" disabled={busy} onClick={() => void save()} className="rounded-xl bg-[#9d1a27] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Enregistrement…' : 'Enregistrer'}</button>}
      </div>
    </section>
  </div>
}
