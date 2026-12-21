import { createHash } from 'node:crypto'
import { prisma } from './db'

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export function walletAvailability() {
  return {
    google: Boolean(
      process.env.GOOGLE_WALLET_ISSUER_ID?.match(/^\d+$/) &&
        process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL &&
        process.env.GOOGLE_WALLET_PRIVATE_KEY,
    ),
    apple: Boolean(
      process.env.APPLE_WALLET_PASS_TYPE_ID &&
        process.env.APPLE_WALLET_TEAM_ID &&
        process.env.APPLE_WALLET_WWDR_CERT_BASE64 &&
        process.env.APPLE_WALLET_SIGNER_CERT_BASE64 &&
        process.env.APPLE_WALLET_SIGNER_KEY_BASE64,
    ),
  }
}

export function findWalletInvitation(token: string) {
  if (!/^[a-f0-9]{64}$/i.test(token)) return Promise.resolve(null)
  return prisma.invitedPerson.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      group: {
        include: {
          event: { include: { program: { orderBy: { position: 'asc' } } } },
          invitation: true,
        },
      },
      response: true,
    },
  })
}

export function walletInvitationUrl(token: string) {
  const baseUrl = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'
  return new URL(`/i/${token}`, baseUrl).toString()
}

export function invitationSettings(invitation: NonNullable<Awaited<ReturnType<typeof findWalletInvitation>>>) {
  const rawSettings = invitation.group.invitation?.settings ?? invitation.group.event.settings
  return JSON.parse(rawSettings) as Record<string, string>
}
