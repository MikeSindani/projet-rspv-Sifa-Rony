import type { CSSProperties, ReactNode } from 'react'
import { SifaRonyTemplate } from './SifaRonyTemplate'
import { invitationTemplates } from '../lib/templates'
import { invitationColor } from '../lib/invitation-color'

export type InvitationStageView = {
  id?: string
  kind?: string
  title: string
  date: string
  startTime: string
  endTime?: string
  venue: string
  address?: string
  mapsUrl?: string
  themeImage?: string
  requiresQr?: boolean
  usesTables?: boolean
  table?: string
  dressCode?: string
  decor?: string
  description?: string
}

export function InvitationTemplateRenderer({
  template,
  settings,
  program,
  guestName,
  invitationNumber,
  invitationLabel,
  rsvpStatus,
  rsvpSlot,
  showRsvp,
  interactiveEnvelope,
  onConfirm,
  coverOnly,
}: {
  template: string
  settings: Record<string, string>
  program: InvitationStageView[]
  guestName?: string
  invitationNumber?: string
  invitationLabel?: string
  rsvpStatus?: string
  rsvpSlot?: ReactNode
  showRsvp?: boolean
  interactiveEnvelope?: boolean
  onConfirm?: () => void
  coverOnly?: boolean
}) {
  const selectedTemplate =
    invitationTemplates.find((item) => item.slug === template) ?? invitationTemplates[0]

  return (
    <div
      data-invitation-template={selectedTemplate.slug}
      style={{ '--invite-accent': invitationColor(settings.accentColor), colorScheme: 'light', color: '#231f20' } as CSSProperties}
    >
      <SifaRonyTemplate
        settings={settings}
        program={program}
        photoEdition={selectedTemplate.slug === 'sifa-rony-photo'}
        guestName={guestName}
        invitationNumber={invitationNumber}
        invitationLabel={invitationLabel}
        rsvpStatus={rsvpStatus}
        interactiveEnvelope={interactiveEnvelope}
        onConfirm={onConfirm}
        coverOnly={coverOnly}
        showRsvp={showRsvp}
        rsvpSlot={
          rsvpSlot ?? (
            <p className="text-center font-serif text-[#5e5953]">
              Le formulaire RSVP sera disponible ici pour vos invités.
            </p>
          )
        }
      />
    </div>
  )
}
