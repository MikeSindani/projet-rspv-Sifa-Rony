import { createFileRoute } from '@tanstack/react-router'
import { auth } from '../lib/server/auth'
import { prisma } from '../lib/server/db'

const handler = ({ request }: { request: Request }) => {
  const url = new URL(request.url)
  if (request.method === 'POST' && url.pathname.startsWith('/api/auth/sign-up')) {
    return Response.json(
      { message: 'L’inscription publique est désactivée. Demandez un compte à l’administrateur.' },
      { status: 403 },
    )
  }
  if (request.method === 'POST' && url.pathname.endsWith('/change-email')) {
    return request.clone().json().then(async (body: { newEmail?: string; currentPassword?: string; callbackURL?: string }) => {
      if (!body.currentPassword) {
        return Response.json({ message: 'Le mot de passe actuel est requis.' }, { status: 400 })
      }

      const verifyUrl = new URL(request.url)
      verifyUrl.pathname = verifyUrl.pathname.replace(/\/change-email$/, '/verify-password')
      const headers = new Headers(request.headers)
      headers.set('Content-Type', 'application/json')
      const verification = await auth.handler(new Request(verifyUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ password: body.currentPassword }),
      }))
      if (!verification.ok) {
        return Response.json({ message: 'Mot de passe actuel incorrect ou session expirée.' }, { status: verification.status })
      }

      return auth.handler(new Request(request.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ newEmail: body.newEmail, callbackURL: body.callbackURL }),
      }))
    }).catch(() => Response.json({ message: 'Demande de changement d’adresse invalide.' }, { status: 400 }))
  }
  if (request.method === 'POST' && url.pathname.endsWith('/sign-in/email')) {
    return request.clone().json().then(async (body: { email?: string }) => {
      const email = body.email?.trim().toLowerCase()
      if (email) {
        const user = await prisma.user.findUnique({ where: { email }, select: { role: true, accessStatus: true } })
        if (user?.role === 'ORGANIZER' && user.accessStatus !== 'ACTIVE') {
          return Response.json({ message: 'Ce compte organisateur est suspendu ou en attente. Contactez l’administrateur.' }, { status: 403 })
        }
      }
      return auth.handler(request)
    }).catch(() => auth.handler(request))
  }
  return auth.handler(request)
}

export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: { GET: handler, POST: handler } },
})
