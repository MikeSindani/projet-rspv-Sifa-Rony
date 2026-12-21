import { createFileRoute } from '@tanstack/react-router'
import { getAuthenticatedUser } from '../lib/server/admin-auth'
import { prisma } from '../lib/server/db'

export const Route = createFileRoute('/api/superadmin/bootstrap')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const user = await getAuthenticatedUser(request)
        if (!user) return Response.json({ error: 'Connexion requise' }, { status: 401 })

        const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } })
        if (adminCount > 0) {
          return Response.json(
            { error: 'Un compte Super Admin existe déjà.' },
            { status: 403 },
          )
        }

        await prisma.user.update({
          where: { id: user.id },
          data: {
            role: 'ADMIN',
            accessStatus: 'ACTIVE',
            manualPaymentStatus: 'PAID',
            maxEvents: 999,
          },
        })

        return Response.json({ ok: true })
      },
    },
  },
})
