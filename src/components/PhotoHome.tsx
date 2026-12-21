import { InvitationTemplateRenderer } from './InvitationTemplateRenderer'
import { invitationTemplates } from '../lib/templates'

export function PhotoHome() {
  const template = invitationTemplates.find((item) => item.slug === 'sifa-rony-photo')!
  return (
    <>
      <InvitationTemplateRenderer
        template={template.slug}
        settings={{
          ...template.settings,
          eventDate: 'Jeudi 24 décembre 2026',
          eventDateIso: '2026-12-24',
          ceremonyVenue: 'Espace Jul Rick House',
          ceremonyTime: '11h30',
          receptionVenue: '',
          receptionTime: '',
        }}
        program={[
          {
            kind: 'civil',
            title: 'Mariage civil',
            date: '2026-12-24',
            startTime: '11:30',
            venue: 'Espace Jul Rick House',
            address: 'Avenue Abidjan, Plateau Karavia',
            dressCode: 'Fluo Tropicale',
            description: 'Célébration de l’union civile',
          },
        ]}
        interactiveEnvelope={false}
        showRsvp={false}
      />
    </>
  )
}
