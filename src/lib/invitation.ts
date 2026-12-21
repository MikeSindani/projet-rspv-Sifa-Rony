/** Shared, versioned types for the wedding invitation API. */
export type InvitationStatus = 'pending' | 'accepted' | 'declined'

export interface InvitationResponse {
  status: InvitationStatus
  attendingEvents: string[]
  dietaryPreference?: string
  allergies?: string
  drinkPreference?: string
  message?: string
}

export interface InvitationPerson {
  id: string
  name: string
  token: string
  response?: InvitationResponse
  checkedInAt?: string
}

export interface InvitationGroup {
  id: string
  number: string
  label: string
  maxGuests: number
  rsvpMode: 'SINGLE' | 'COUPLE' | 'INDIVIDUAL'
  table?: string
  people: InvitationPerson[]
}

export interface WeddingEvent {
  id: string
  slug: string
  name: string
  template: string
  settings: Record<string, unknown>
  groups: InvitationGroup[]
}

export interface InvitationStore {
  version: 1
  events: WeddingEvent[]
}
