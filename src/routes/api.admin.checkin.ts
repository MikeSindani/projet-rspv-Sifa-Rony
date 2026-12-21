import { createFileRoute } from '@tanstack/react-router'
import { createHash } from 'node:crypto'
import { auth } from '../lib/server/auth'
import { prisma } from '../lib/server/db'

export const Route = createFileRoute('/api/admin/checkin')({
  server: { handlers: { POST: async ({ request }) => {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session) return Response.json({ error: 'Connexion requise' }, { status: 401 })
    let token: string
    try { token = (await request.json()).token } catch { return Response.json({ error: 'JSON invalide' }, { status: 400 }) }
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) return Response.json({ error: 'QR invalide' }, { status: 400 })
    const person = await prisma.invitedPerson.findUnique({ where: { tokenHash: createHash('sha256').update(token).digest('hex') }, include: { group: { include: { event: true } }, response: true, checkIn: true } })
    if (!person || person.group.event.ownerId !== session.user.id) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
    if (!person.group.event.isActive) return Response.json({ error: 'Cet événement est désactivé.' }, { status: 409 })
    if (person.response?.status !== 'accepted') return Response.json({ error: 'Cette personne n’a pas confirmé sa présence' }, { status: 409 })
    if (person.checkIn) return Response.json({ error: 'Personne déjà sur place', alreadyCheckedIn: true, name: person.name, group: person.group.label, number: person.group.number, table: person.table, scannedAt: person.checkIn.scannedAt }, { status: 409 })
    await prisma.checkIn.create({ data: { personId: person.id, scannedBy: session.user.id } })
    return Response.json({ ok: true, name: person.name, group: person.group.label, number: person.group.number, table: person.table })
  } } },
})
