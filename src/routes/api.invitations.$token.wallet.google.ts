import { createHash, createSign } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'
import {
  findWalletInvitation,
  invitationSettings,
  walletAvailability,
  walletInvitationUrl,
} from '../lib/server/wallet'
import { invitationColor } from '../lib/invitation-color'

function base64Url(value: string | Buffer) {
  return Buffer.from(value).toString('base64url')
}

export const Route = createFileRoute('/api/invitations/$token/wallet/google')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const invite = await findWalletInvitation(params.token)
        if (!invite) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        if (invite.response?.status !== 'accepted') {
          return Response.json({ error: 'Confirmez votre présence avant d’ajouter le billet.' }, { status: 409 })
        }

        const availability = walletAvailability()
        if (!availability.google) {
          return Response.json({ error: 'Google Wallet n’est pas encore configuré.' }, { status: 503 })
        }

        const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID!
        const serviceAccount = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL!
        const privateKey = process.env.GOOGLE_WALLET_PRIVATE_KEY!.replace(/\\n/g, '\n')
        const event = invite.group.event
        const settings = invitationSettings(invite)
        const stage = event.program.find((item) => item.kind === 'religious') ?? event.program[0]
        const classId = `${issuerId}.event_${createHashHex(event.id).slice(0, 24)}`
        const objectId = `${issuerId}.invite_${createHashHex(params.token).slice(0, 40)}`
        const language = 'fr-FR'
        const eventDate = stage?.date
          ? `${new Date(`${stage.date}T12:00:00`).toLocaleDateString('fr-FR')}${stage.startTime ? ` · ${stage.startTime}` : ''}`
          : ''
        const venue = [stage?.venue, stage?.address].filter(Boolean).join(', ')
        const inviteUrl = walletInvitationUrl(params.token)

        const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
        const payload = base64Url(JSON.stringify({
          iss: serviceAccount,
          aud: 'google',
          typ: 'savetowallet',
          iat: Math.floor(Date.now() / 1000),
          origins: [new URL(inviteUrl).origin],
          payload: {
            eventTicketClasses: [{
              id: classId,
              issuerName: 'Gather',
              reviewStatus: 'UNDER_REVIEW',
              eventName: { defaultValue: { language, value: event.name } },
              venue: {
                name: { defaultValue: { language, value: stage?.venue || event.name } },
                address: { defaultValue: { language, value: stage?.address || stage?.venue || '' } },
              },
            }],
            eventTicketObjects: [{
              id: objectId,
              classId,
              state: 'ACTIVE',
              ticketHolderName: invite.name,
              ticketNumber: invite.group.number,
              barcode: { type: 'QR_CODE', value: inviteUrl },
              hexBackgroundColor: invitationColor(settings.accentColor),
              textModulesData: [
                ...(eventDate ? [{ id: 'event_date', header: 'DATE', body: eventDate }] : []),
                ...(venue ? [{ id: 'event_venue', header: 'LIEU', body: venue }] : []),
                { id: 'invitation', header: 'INVITATION', body: invite.group.label },
              ],
              linksModuleData: {
                uris: [{ uri: inviteUrl, description: 'Ouvrir mon invitation' }],
              },
            }],
          },
        }))
        const unsigned = `${header}.${payload}`

        try {
          const signer = createSign('RSA-SHA256')
          signer.update(unsigned)
          signer.end()
          const signature = signer.sign(privateKey).toString('base64url')
          const saveUrl = `https://pay.google.com/gp/v/save/${unsigned}.${signature}`
          return new Response(null, {
            status: 303,
            headers: { Location: saveUrl, 'Cache-Control': 'no-store' },
          })
        } catch (error) {
          console.error('Google Wallet token generation failed', error)
          return Response.json({ error: 'Impossible de préparer le pass Google Wallet. Vérifiez la clé du compte émetteur.' }, { status: 500 })
        }
      },
    },
  },
})

function createHashHex(value: string) {
  return createHash('sha256').update(value).digest('hex')
}
