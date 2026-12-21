import { createFileRoute } from '@tanstack/react-router'
import { getAuthenticatedUser } from '../lib/server/admin-auth'
import { prisma } from '../lib/server/db'

export const Route = createFileRoute('/api/admin/profile')({
  server: { handlers: {
    PATCH: async ({ request }) => {
      const user = await getAuthenticatedUser(request)
      if (!user) return Response.json({ error: 'Connexion requise' }, { status: 401 })
      let data: { name?: string }
      try { data = await request.json() } catch { return Response.json({ error: 'JSON invalide' }, { status: 400 }) }
      const name = data.name?.trim().slice(0, 100)
      if (!name) return Response.json({ error: 'Le nom est requis' }, { status: 400 })
      await prisma.user.update({ where: { id: user.id }, data: { name } })
      return Response.json({ ok: true, name })
    },
  } },
})
