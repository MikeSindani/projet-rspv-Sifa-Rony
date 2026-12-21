import { createFileRoute } from '@tanstack/react-router'
import { createHash } from 'node:crypto'
import { prisma } from '../lib/server/db'
import {
  parseCustomAnswers,
  parseRsvpQuestions,
  validateAndSanitizeAnswers,
} from '../lib/rsvp-questions'
import { walletAvailability } from '../lib/server/wallet'

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')
const cut = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max) : ''

export const Route = createFileRoute('/api/invitations/$token')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[a-f0-9]{64}$/i.test(params.token)) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        const person = await prisma.invitedPerson.findUnique({ where: { tokenHash: hashToken(params.token) }, include: { group: { include: { event: true, invitation: true } }, response: true, checkIn: true, seats: true, attendances: true } })
        if (!person) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        if (!person.group.event.isActive) return Response.json({ error: 'Cet événement est temporairement désactivé.' }, { status: 403 })
        const program = await prisma.eventStage.findMany({ where: { eventId: person.group.eventId }, orderBy: { position: 'asc' } })
        const couplePeople = person.group.rsvpMode === 'COUPLE'
          ? await prisma.invitedPerson.findMany({
              where: { groupId: person.groupId },
              include: { response: true, checkIn: true, seats: true, attendances: true },
            })
          : null
        return Response.json({
          event: {
            slug: person.group.event.slug,
            name: person.group.event.name,
            template: person.group.invitation?.template ?? person.group.event.template,
            settings: JSON.parse(person.group.invitation?.settings ?? person.group.event.settings),
            rsvpQuestions: parseRsvpQuestions(person.group.event.rsvpQuestions),
            program,
            wallet: walletAvailability(),
          },
          invitation: { name: person.group.invitation?.name ?? 'Invitation principale', number: person.group.number, label: person.group.label, maxGuests: person.group.maxGuests, rsvpMode: person.group.rsvpMode, table: person.table },
          person: {
            id: person.id,
            name: person.name,
            table: person.table,
            seats: person.seats.map(({ stageId, label }) => ({ stageId, label })),
            attendedStageIds: person.attendances.map(({ stageId }) => stageId),
            response: person.response && {
              ...person.response,
              attendingEvents: JSON.parse(person.response.attendingEvents),
              customAnswers: parseCustomAnswers(person.response.customAnswers),
            },
            checkedIn: Boolean(person.checkIn),
            checkedInAt: person.checkIn?.scannedAt ?? null,
          },
          ...(couplePeople ? {
            people: couplePeople.map((member) => ({
              id: member.id,
              name: member.name,
              table: member.table,
              seats: member.seats.map(({ stageId, label }) => ({ stageId, label })),
              attendedStageIds: member.attendances.map(({ stageId }) => stageId),
              ticketToken: member.inviteToken,
              checkedIn: Boolean(member.checkIn),
              checkedInAt: member.checkIn?.scannedAt ?? null,
              response: member.response && {
                ...member.response,
                attendingEvents: JSON.parse(member.response.attendingEvents),
                customAnswers: parseCustomAnswers(member.response.customAnswers),
              },
            })),
          } : {}),
        }, { headers: { 'Cache-Control': 'no-store' } })
      },
      POST: async ({ params, request }) => {
        if (!/^[a-f0-9]{64}$/i.test(params.token)) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        let data: Record<string, unknown>
        try { data = await request.json() as Record<string, unknown> } catch { return Response.json({ error: 'JSON invalide' }, { status: 400 }) }
        if (data.personId !== undefined && typeof data.personId !== 'string') {
          return Response.json({ error: 'Personne à confirmer invalide' }, { status: 400 })
        }
        if (!['accepted', 'declined'].includes(String(data.status)) || !Array.isArray(data.attendingEvents) || !data.attendingEvents.every((x) => typeof x === 'string')) return Response.json({ error: 'Réponse invalide' }, { status: 400 })
        const linkPerson = await prisma.invitedPerson.findUnique({ where: { tokenHash: hashToken(params.token) }, include: { group: { include: { event: true, invitation: true } } } })
        if (!linkPerson) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        if (!linkPerson.group.event.isActive) return Response.json({ error: 'Cet événement est temporairement désactivé.' }, { status: 403 })
        let person = linkPerson
        if (typeof data.personId === 'string' && data.personId !== linkPerson.id) {
          if (linkPerson.group.rsvpMode !== 'COUPLE') {
            return Response.json({ error: 'Ce lien ne permet de répondre que pour la personne invitée' }, { status: 403 })
          }
          const targetPerson = await prisma.invitedPerson.findFirst({
            where: { id: data.personId, groupId: linkPerson.groupId },
            include: { group: { include: { event: true, invitation: true } } },
          })
          if (!targetPerson) return Response.json({ error: 'Personne introuvable dans ce couple' }, { status: 404 })
          person = targetPerson
        }
        const program = await prisma.eventStage.findMany({ where: { eventId: person.group.eventId }, select: { id: true } })
        if ((data.attendingEvents as string[]).some((stageId) => !program.some((stage) => stage.id === stageId))) return Response.json({ error: 'Une étape sélectionnée est invalide' }, { status: 400 })

        let customAnswersJson = '{}'
        if (data.status === 'accepted') {
          const questions = parseRsvpQuestions(person.group.event.rsvpQuestions)
          const { answers, error } = validateAndSanitizeAnswers(data.customAnswers, questions)
          if (error) return Response.json({ error }, { status: 400 })
          customAnswersJson = JSON.stringify(answers)
        }

        const payload = {
          status: data.status as string,
          attendingEvents: JSON.stringify((data.attendingEvents as string[]).slice(0, 20)),
          customAnswers: customAnswersJson,
          dietaryPreference: cut(data.dietaryPreference, 300),
          allergies: cut(data.allergies, 500),
          drinkPreference: cut(data.drinkPreference, 300),
          message: cut(data.message, 1000),
        }
        const response = await prisma.rSVPResponse.upsert({ where: { personId: person.id }, create: { personId: person.id, ...payload }, update: payload })
        return Response.json({
          ok: true,
          personId: person.id,
          response: {
            ...response,
            attendingEvents: JSON.parse(response.attendingEvents),
            customAnswers: parseCustomAnswers(response.customAnswers),
          },
        })
      },
    },
  },
})
