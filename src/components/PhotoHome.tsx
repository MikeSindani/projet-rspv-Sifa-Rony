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
          ceremonyVenue: 'N° 53, Avenue Lubilanshi, coin Okito',
          ceremonyTime: '13h00',
          receptionVenue: '',
          receptionTime: '',
        }}
        program={[
          {
            kind: 'civil',
            title: 'Mariage civil',
            date: '2026-12-24',
            startTime: '13:00',
            venue: 'N° 53, Avenue Lubilanshi, coin Okito',
            address: 'Entre le Bâtiment du 30 juin et le Musée National de Lubumbashi',
            dressCode: 'Fluo Tropicale',
            description: 'Célébration de l’union civile',
          },
        ]}
        showRsvp={false}
      />
    </>
  )
}
