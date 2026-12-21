import { createFileRoute } from '@tanstack/react-router'
import {
  clearPinCookieHeader,
  createPinCookieHeader,
  hasValidAdminPin,
  verifyAdminPin,
} from '../lib/server/admin-auth'

export const Route = createFileRoute('/api/superadmin/pin')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        return Response.json({ unlocked: hasValidAdminPin(request) })
      },
      POST: async ({ request }) => {
        let pin = ''
        try {
          const body = (await request.json()) as { pin?: unknown }
          pin = typeof body.pin === 'string' ? body.pin.trim() : ''
        } catch {
          return Response.json({ error: 'JSON invalide' }, { status: 400 })
        }

        if (!/^\d{4}$/.test(pin)) {
          return Response.json({ error: 'Entrez un code PIN à 4 chiffres.' }, { status: 400 })
        }

        if (!verifyAdminPin(pin)) {
          return Response.json({ error: 'Code PIN administrateur incorrect.' }, { status: 401 })
        }

        return Response.json(
          { ok: true },
          { headers: { 'Set-Cookie': createPinCookieHeader() } },
        )
      },
      DELETE: async () => {
        return Response.json(
          { ok: true },
          { headers: { 'Set-Cookie': clearPinCookieHeader() } },
        )
      },
    },
  },
})
