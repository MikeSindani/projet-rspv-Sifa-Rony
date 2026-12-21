export const DEFAULT_INVITATION_COLOR = '#9d1a27'

export function invitationColor(value: unknown): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
    ? value
    : DEFAULT_INVITATION_COLOR
}
