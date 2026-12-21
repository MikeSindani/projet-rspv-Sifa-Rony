import { createFileRoute } from '@tanstack/react-router'
import { createHash } from 'node:crypto'
import { auth } from '../lib/server/auth'
import { prisma } from '../lib/server/db'

export const Route = createFileRoute('/api/admin/checkin')({
  server: { handlers: { POST: async ({ request }) => {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session) return Response.json({ error: 'Connexion requise' }, { status: 401 })
    let token: string
    let stageId: string | undefined
    try {
      const body = await request.json()
      token = body.token
      stageId = typeof body.stageId === 'string' && body.stageId ? body.stageId : undefined
    } catch { return Response.json({ error: 'JSON invalide' }, { status: 400 }) }
    if (!stageId) return Response.json({ error: 'Sélectionnez une cérémonie avec contrôle QR.' }, { status: 400 })
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) return Response.json({ error: 'QR invalide' }, { status: 400 })
    const person = await prisma.invitedPerson.findUnique({ where: { tokenHash: createHash('sha256').update(token).digest('hex') }, include: { group: { include: { event: true } }, response: true, checkIn: true, attendances: true, seats: true } })
    if (!person || person.group.event.ownerId !== session.user.id) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
    if (!person.group.event.isActive) return Response.json({ error: 'Cet événement est désactivé.' }, { status: 409 })
    if (person.response?.status !== 'accepted') return Response.json({ error: 'Cette personne n’a pas confirmé sa présence' }, { status: 409 })
    const stage = await prisma.eventStage.findFirst({ where: { id: stageId, eventId: person.group.eventId, requiresQr: true } })
    if (!stage) return Response.json({ error: 'Cette cérémonie ne demande pas de contrôle QR pour cette invitation.' }, { status: 400 })
    const table = stage.usesTables ? person.seats.find((seat) => seat.stageId === stage.id)?.label ?? null : null
    const previous = stageId ? person.attendances.find((item) => item.stageId === stageId) : person.checkIn
    if (previous) return Response.json({ error: 'Personne déjà sur place', alreadyCheckedIn: true, name: person.name, group: person.group.label, number: person.group.number, table, scannedAt: previous.scannedAt, stage: stage.title }, { status: 409 })
    await prisma.$transaction(async (tx) => {
      await tx.checkIn.upsert({ where: { personId: person.id }, create: { personId: person.id, scannedBy: session.user.id }, update: {} })
      if (stage) await tx.stageAttendance.upsert({
        where: { personId_stageId: { personId: person.id, stageId: stage.id } },
        create: { personId: person.id, stageId: stage.id }, update: {},
      })
    })
    return Response.json({ ok: true, name: person.name, group: person.group.label, number: person.group.number, table, stage: stage.title })
  } } },
})
