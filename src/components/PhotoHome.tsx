import { Link } from '@tanstack/react-router'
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
          ceremonyTime: '11h00',
          receptionVenue: '',
          receptionTime: '',
        }}
        program={[
          {
            kind: 'civil',
            title: 'Mariage civil',
            date: '2026-12-24',
            startTime: '11:00',
            venue: 'N° 53, Avenue Lubilanshi, coin Okito',
            address: 'Entre le Bâtiment du 30 juin et le Musée National de Lubumbashi',
            dressCode: 'Fluo Tropicale',
            description: 'Célébration de l’union civile',
          },
        ]}
        interactiveEnvelope={false}
        rsvpSlot={<div className="text-center text-[#51443d]"><p className="font-serif text-lg">Pour confirmer votre présence, ouvrez le lien personnel reçu avec votre invitation.</p><Link to="/admin" className="mt-4 inline-block rounded-full border border-[#9d1a27] px-5 py-2 text-sm font-semibold text-[#9d1a27]">Espace organisateur</Link></div>}
      />
    </>
  )
}
