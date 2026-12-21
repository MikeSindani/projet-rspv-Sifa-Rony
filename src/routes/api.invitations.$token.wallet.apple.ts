import { createHash } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'
import { PKPass } from 'passkit-generator'
import {
  findWalletInvitation,
  invitationSettings,
  walletAvailability,
  walletInvitationUrl,
} from '../lib/server/wallet'
import { invitationColor } from '../lib/invitation-color'

const walletIcons = {
  'icon.png': 'iVBORw0KGgoAAAANSUhEUgAAAB0AAAAdCAYAAABWk2cPAAAAYUlEQVR4nGOYK6X+n96YYdRSQhgEhrel2ABNLcUHqG4pKYAqlpIDKLKUEkCWpdQAg99SaoLBayktwKilNLMQm8WjltLP0pGTekmxmBR1VCnwyVFHlKXoBlNT3dBq9w45SwHvuhKp3o5ygwAAAABJRU5ErkJggg==',
  'icon@2x.png': 'iVBORw0KGgoAAAANSUhEUgAAADoAAAA6CAYAAADhu0ooAAAArUlEQVR4nO3Puw2AQAwEUeqgAaqmVogI0cHhz9rMSJtafsu+bscftmQ/ABQoUKBAOy4cetUWelcr6Kjy0LeVhM5WCvo1eah1klCvpKDeSUCjSoVGlwLNKhSaHVBLqEquULVcoKoBnYGqB/QNtEpAgRZEXgEFClQ7oECBagcU6N+glbAjB9BK2CcGoF5Yr3tmUIvnvO+ZQWcfjL5nBn36YPY9M2ilAe02oN0GtNtOiehKob1Z/hYAAAAASUVORK5CYII=',
  'icon@3x.png': 'iVBORw0KGgoAAAANSUhEUgAAAFcAAABXCAYAAABxyNlsAAABXUlEQVR4nO3cQU4DQQxE0ZyDC3BqzgpCWcACiXQy5XLZ/0teu/3Wo7l9vL1/Mpq5uR8wecAFN3PABTdzwAU3c8AFN3OicL9zvwHcJhOD+zv3W0bh/pX7TfG4j+R+YyTuSe63xuC+kvvtrXGvyH1DO1xF7pta4Cpz32bFrWgdrqMVuM5G43ZoJG6nRuF2bARu56JxE4rETSoKN7EI3ORa404IXGEtcSfVCndi4AprgTs5K+6GwBVmwd0UuMJKcTcGrrAS3M2BKwxcYVJcOgMG9zBwhYErTIJLP4ErDFxh4AoDVxi4wsAVBq4wcIWBKwxcYeAKuxwX4HsnXuAeBq4wGe524FMrcA+S424FfsYJ3Acrw90G/KxR1Pe5rp0W3Mpj3TstuBXHdtlpwVUd23lvKe7Vx3bfacF95eDkvaW4/x1dtde52/5HvMkDLriZAy64mQMuuJkDLriZA65wvgBxsZsvzCZPUgAAAABJRU5ErkJggg==',
}

export const Route = createFileRoute('/api/invitations/$token/wallet/apple')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const invite = await findWalletInvitation(params.token)
        if (!invite) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        if (invite.response?.status !== 'accepted') {
          return Response.json({ error: 'Confirmez votre présence avant d’ajouter le billet.' }, { status: 409 })
        }

        const availability = walletAvailability()
        if (!availability.apple) {
          return Response.json({ error: 'Apple Wallet n’est pas encore configuré.' }, { status: 503 })
        }

        const event = invite.group.event
        const settings = invitationSettings(invite)
        const stage = event.program.find((item) => item.kind === 'religious') ?? event.program[0]
        const accentColor = invitationColor(settings.accentColor)
        const rgb = accentColor.slice(1).match(/.{2}/g)!.map((part) => Number.parseInt(part, 16))
        const rgbColor = `rgb(${rgb.join(', ')})`
        const dateLabel = stage?.date
          ? `${new Date(`${stage.date}T12:00:00`).toLocaleDateString('fr-FR')}${stage.startTime ? ` · ${stage.startTime}` : ''}`
          : 'Date à préciser'
        const venueLabel = [stage?.venue, stage?.address].filter(Boolean).join(', ') || 'Lieu à préciser'
        const passProps = {
          formatVersion: 1,
          passTypeIdentifier: process.env.APPLE_WALLET_PASS_TYPE_ID!,
          teamIdentifier: process.env.APPLE_WALLET_TEAM_ID!,
          serialNumber: createHash('sha256').update(params.token).digest('hex'),
          organizationName: 'Gather',
          description: `Invitation ${event.name}`,
          logoText: 'Gather',
          foregroundColor: 'rgb(255, 255, 255)',
          backgroundColor: rgbColor,
          labelColor: 'rgb(255, 255, 255)',
          eventTicket: {
            primaryFields: [{ key: 'event', label: 'ÉVÉNEMENT', value: event.name }],
            secondaryFields: [{ key: 'guest', label: 'INVITÉ·E', value: invite.name }],
            auxiliaryFields: [
              { key: 'date', label: 'DATE', value: dateLabel },
              { key: 'venue', label: 'LIEU', value: venueLabel },
            ],
            backFields: [
              { key: 'invitation', label: 'INVITATION', value: invite.group.label },
              { key: 'number', label: 'RÉFÉRENCE', value: invite.group.number },
              { key: 'link', label: 'FAIRE-PART', value: walletInvitationUrl(params.token) },
            ],
          },
        }

        try {
          const pass = new PKPass(
            {
              ...Object.fromEntries(Object.entries(walletIcons).map(([name, value]) => [name, Buffer.from(value, 'base64')])),
              'pass.json': Buffer.from(JSON.stringify(passProps)),
            },
            {
              wwdr: Buffer.from(process.env.APPLE_WALLET_WWDR_CERT_BASE64!, 'base64'),
              signerCert: Buffer.from(process.env.APPLE_WALLET_SIGNER_CERT_BASE64!, 'base64'),
              signerKey: Buffer.from(process.env.APPLE_WALLET_SIGNER_KEY_BASE64!, 'base64'),
              ...(process.env.APPLE_WALLET_SIGNER_KEY_PASSPHRASE
                ? { signerKeyPassphrase: process.env.APPLE_WALLET_SIGNER_KEY_PASSPHRASE }
                : {}),
            },
          )
          pass.setBarcodes({
            format: 'PKBarcodeFormatQR',
            message: walletInvitationUrl(params.token),
            messageEncoding: 'iso-8859-1',
            altText: `Invitation de ${invite.name}`,
          })
          const filename = `gather-${invite.group.number.replace(/[^a-z0-9_-]/gi, '-')}.pkpass`
          return new Response(new Uint8Array(pass.getAsBuffer()), {
            headers: {
              'Content-Type': 'application/vnd.apple.pkpass',
              'Content-Disposition': `attachment; filename="${filename}"`,
              'Cache-Control': 'private, no-store',
            },
          })
        } catch (error) {
          console.error('Apple Wallet pass generation failed', error)
          return Response.json({ error: 'Impossible de générer le pass Apple Wallet. Vérifiez les certificats.' }, { status: 500 })
        }
      },
    },
  },
})
