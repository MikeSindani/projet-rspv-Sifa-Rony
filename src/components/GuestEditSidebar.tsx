import { useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'

type Seat = { stageId: string; label: string }
type Stage = { id: string; title: string; usesTables?: boolean }
type Group = { id: string; label: string; number: string; rsvpMode: string }

export type GuestEditValues = {
  name: string
  groupId: string
  newGroupName: string
  seats: Seat[]
}

export function GuestEditSidebar({ guest, groups, stages, seatOptions, onClose, onSave, onReset }: {
  guest: { name: string; group: Group; seats?: Seat[] }
  groups: Group[]
  stages: Stage[]
  seatOptions: Seat[]
  onClose: () => void
  onSave: (values: GuestEditValues) => Promise<void>
  onReset: () => Promise<void>
}) {
  const enabled = stages.filter((stage) => stage.usesTables)
  const [name, setName] = useState(guest.name)
  const [groupId, setGroupId] = useState(guest.group.id)
  const [newGroupName, setNewGroupName] = useState('')
  const [seats, setSeats] = useState<Record<string, string>>(() =>
    Object.fromEntries(enabled.map((stage) => [stage.id, guest.seats?.find((seat) => seat.stageId === stage.id)?.label ?? ''])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [busy, onClose])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSave({ name: name.trim(), groupId, newGroupName: newGroupName.trim(),
        seats: enabled.map((stage) => ({ stageId: stage.id, label: seats[stage.id] ?? '' })) })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.')
    } finally { setBusy(false) }
  }
  async function reset() {
    setBusy(true)
    setError('')
    try {
      await onReset()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Réinitialisation impossible.')
    } finally { setBusy(false) }
  }
  const input = 'mt-1.5 w-full rounded-lg border border-[#e2d7d9] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9d1a27]'
  return <div className="fixed inset-0 z-[110] flex justify-end bg-black/40" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
    <section role="dialog" aria-modal="true" aria-label="Modifier l’invité" className="flex h-full w-full max-w-md flex-col bg-white text-[#34272a] shadow-xl">
      <header className="flex items-start justify-between border-b border-[#ede6e7] p-5">
        <div><p className="text-xs font-semibold text-[#9d1a27]">Invités</p><h2 className="mt-1 text-xl font-semibold">Modifier l’invité</h2></div>
        <button type="button" aria-label="Fermer" disabled={busy} onClick={onClose}><X size={22}/></button>
      </header>
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <label className="block text-sm font-medium">Nom de la personne
            <input autoFocus required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={input}/>
          </label>
          <label className="block text-sm font-medium">Groupe
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={input}>
              <option value={guest.group.id}>{guest.group.label} · {guest.group.number} (actuel)</option>
              {guest.group.rsvpMode !== 'COUPLE' && groups.filter((group) => group.id !== guest.group.id && group.rsvpMode === 'INDIVIDUAL').map((group) =>
                <option key={group.id} value={group.id}>{group.label} · {group.number}</option>)}
              {guest.group.rsvpMode === 'COUPLE' ? <option value="convert">Convertir le couple en groupe / amis</option> : <option value="new">Créer un groupe / amis</option>}
            </select>
          </label>
          {guest.group.rsvpMode === 'COUPLE' && <p className="text-xs text-[#7b6e71]">La conversion concerne les deux personnes du couple et leur donnera des liens individuels.</p>}
          {groupId === 'new' && <label className="block text-sm font-medium">Nom du nouveau groupe
            <input required maxLength={120} value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} className={input}/>
          </label>}
          <fieldset className="space-y-4">
            <legend className="mb-2 font-semibold">Tables et bancs</legend>
            {!enabled.length && <p className="text-sm text-[#7b6e71]">Aucune cérémonie avec tables activées.</p>}
            {enabled.map((stage, index) => <label key={stage.id} className="block text-sm font-medium">{stage.title}
              <input list={`guest-seat-${stage.id}-${index}`} maxLength={40} value={seats[stage.id] ?? ''}
                onChange={(e) => setSeats((values) => ({ ...values, [stage.id]: e.target.value }))}
                placeholder="Ex. Table A12 ou Banc B" className={input}/>
              <datalist id={`guest-seat-${stage.id}-${index}`}>
                {[...new Set(seatOptions.filter((seat) => seat.stageId === stage.id).map((seat) => seat.label))]
                  .map((label) => <option key={label} value={label}/>)}
              </datalist>
            </label>)}
          </fieldset>
          <section className="rounded-xl border border-rose-200 p-4">
            <h3 className="text-sm font-semibold text-rose-700">Réinitialiser l’invitation</h3>
            <p className="mt-1 text-xs text-[#7b6e71]">Efface la réponse RSVP et les arrivées de cette personne. Son lien, son groupe et ses tables restent conservés.</p>
            {confirmReset ? <div className="mt-3 space-y-3" role="alert">
              <p className="text-sm font-medium">Confirmer la suppression de sa réponse et de ses scans ? Cette action est irréversible.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => void reset()} className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Confirmer la réinitialisation</button>
                <button type="button" disabled={busy} onClick={() => setConfirmReset(false)} className="rounded-lg border px-3 py-2 text-sm">Annuler</button>
              </div>
            </div> : <button type="button" disabled={busy} onClick={() => setConfirmReset(true)} className="mt-3 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700">Réinitialiser</button>}
          </section>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        </div>
        <footer className="flex justify-end gap-3 border-t border-[#ede6e7] p-5">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-[#e2d7d9] px-4 py-2 text-sm">Annuler</button>
          <button disabled={busy} className="rounded-lg bg-[#9d1a27] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </footer>
      </form>
    </section>
  </div>
}
