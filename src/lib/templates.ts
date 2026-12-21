export type InvitationTemplate = {
  slug: string
  name: string
  description: string
  accent: string
  settings: Record<string, string>
}

const classicTemplate: InvitationTemplate = {
  slug: 'sifa-rony-classic',
  name: 'Sifa & Rony — Classique',
  description: 'Le modèle de faire-part original, élégant et floral.',
  accent: '#9d1a27',
  settings: {
    coupleNames: 'Sifa Djuma & Rony Kaleng',
    eventTitle: 'Mariage de Sifa & Rony',
    eventDate: 'Samedi 26 décembre 2026',
    eventDateIso: '2026-12-26',
    city: 'Lubumbashi',
    ceremonyVenue: 'Paroisse Saint Laurent',
    ceremonyTime: '15h00',
    receptionVenue: '20 avenue LOFOI',
    receptionTime: '19h30',
    rsvpDeadline: '30 novembre 2026',
    welcomeText: 'Nous serions heureux de célébrer ce jour avec vous.',
    accentColor: '#9d1a27',
    contactName: 'Sifa & Rony',
    contactPhone: '',
    contactEmail: '',
    presentationMode: 'photo',
    coverImageUrl: '/templates/photo-classique/portrait-couple.png',
    coverImageAlt: 'Portrait du couple',
    galleryImageUrl: '/templates/photo-classique/portrait-salon.png',
    galleryImageAlt: 'Portrait des mariés dans le salon',
    extraImageUrl1: '/templates/photo-classique/couverture.png',
    extraImageUrl2: '/templates/photo-classique/galerie.png',
  },
}

export const invitationTemplates: InvitationTemplate[] = [
  classicTemplate,
  {
    ...classicTemplate,
    slug: 'sifa-rony-photo',
    name: 'Template classique avec photo',
    description: 'Le faire-part classique avec une couverture et une galerie de portraits.',
    settings: {
      ...classicTemplate.settings,
      presentationMode: 'photo',
      coverImageUrl: '/templates/photo-classique/portrait-couple.png',
      coverImageAlt: 'Portrait du couple',
      galleryImageUrl: '/templates/photo-classique/portrait-salon.png',
      galleryImageAlt: 'Deuxième portrait du couple',
    },
  },
]

export function templateSettings(slug: string, overrides?: unknown) {
  const template = invitationTemplates.find((item) => item.slug === slug) ?? invitationTemplates[0]
  return { ...template.settings, ...(overrides && typeof overrides === 'object' ? overrides as Record<string, unknown> : {}) }
}

export function sanitizeTemplateSettings(settings?: Record<string, unknown>) {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(settings ?? {})) {
    if (typeof value !== 'string') continue
    const text = value.trim()
    if (key === 'accentColor' && !/^#[0-9a-f]{6}$/i.test(text)) continue
    if ((key === 'coverImageUrl' || key === 'galleryImageUrl' || /^extraImageUrl[1-6]$/.test(key)) && text.startsWith('data:')) {
      if (text.length <= 2_000_000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(text)) result[key] = text
    } else {
      result[key] = text.slice(0, 500)
    }
  }
  return result
}
