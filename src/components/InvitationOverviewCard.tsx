import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Eye, Trash2, X } from 'lucide-react'
import { InvitationTemplateRenderer, type InvitationStageView } from './InvitationTemplateRenderer'
import { invitationTemplates } from '../lib/templates'

type InvitationView = {
  id: string
  name: string
  template: string
  settings: Record<string, string>
  groups: Array<{ people: Array<{ name: string; response?: { status: string } | null }> }>
}

export function InvitationOverviewCard({ invitation, program, onOpen, onPreview, onDelete, deleting }: {
  invitation: InvitationView
  program: InvitationStageView[]
  onOpen: () => void
  onPreview: () => void
  onDelete?: () => void
  deleting?: boolean
}) {
  const frame = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  const people = invitation.groups.flatMap((group) => group.people)
  const template = invitationTemplates.find((item) => item.slug === invitation.template)
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const update = () => setScale(element.clientWidth / 1000)
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <article className="overflow-hidden rounded-2xl border border-[#ede6e7] bg-white shadow-xs">
      <div ref={frame} className="relative aspect-[16/9] overflow-hidden bg-[#f2e4cc]">
        <div inert aria-hidden="true" className="pointer-events-none absolute left-0 top-0 w-[1000px] origin-top-left" style={{ transform: `scale(${scale})` }}>
          <InvitationTemplateRenderer template={invitation.template} settings={invitation.settings} program={program}
            guestName={people[0]?.name} interactiveEnvelope={false} coverOnly showRsvp={false}/>
        </div>
        <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white"><Eye size={13} className="mr-1 inline"/> Aperçu</span>
        <button type="button" onClick={onPreview} aria-label={`Aperçu de ${invitation.name}`} className="absolute inset-0 w-full"/>
      </div>
    <div className="space-y-3 p-4">
      <div><h3 className="font-semibold">{invitation.name}</h3>
        <p className="mt-1 text-sm text-[#7b6e71]">Modèle · {template?.name ?? invitation.template}</p>
        <p className="mt-1 text-xs text-[#8f8386]">{people.length} personne(s) · {people.filter((person) => person.response?.status === 'accepted').length} confirmée(s)</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onPreview} className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5dadd] px-3 py-2 text-xs font-semibold text-[#9d1a27]"><Eye size={14}/> Voir l’aperçu</button>
        <button type="button" onClick={onOpen} className="inline-flex items-center gap-1.5 rounded-lg bg-[#9d1a27] px-3 py-2 text-xs font-semibold text-white"><ExternalLink size={14}/> Ouvrir</button>
        {onDelete && <button type="button" disabled={deleting} onClick={onDelete} aria-label={`Supprimer ${invitation.name}`} className="rounded-lg border border-rose-200 p-2 text-rose-700 disabled:opacity-50"><Trash2 size={14}/></button>}
      </div>
    </div>
  </article>
}

export function InvitationReadPreview({ invitation, program, onClose }: {
  invitation: InvitationView
  program: InvitationStageView[]
  onClose: () => void
}) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current?.focus()
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])
  return <div className="fixed inset-0 z-[105] overflow-y-auto bg-black/55 p-3 sm:p-6" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onClose()
  }}>
    <section role="dialog" aria-modal="true" aria-label="Aperçu de l’invitation" className="mx-auto max-w-5xl overflow-hidden rounded-2xl bg-white text-[#302321] shadow-xl">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#eadfe1] bg-white p-4">
        <div><p className="text-xs font-semibold text-[#9d1a27]">Aperçu de l’invitation</p><h2 className="font-semibold">{invitation.name}</h2></div>
        <button ref={close} type="button" onClick={onClose} aria-label="Fermer l’aperçu" className="rounded-lg border border-[#eadfe1] p-2"><X size={20}/></button>
      </header>
      <div className="max-h-[78vh] overflow-y-auto">
        <InvitationTemplateRenderer template={invitation.template} settings={invitation.settings} program={program}
          guestName={invitation.groups.flatMap((group) => group.people)[0]?.name} interactiveEnvelope={false} showRsvp={false}/>
      </div>
    </section>
  </div>
}
