import { createFileRoute } from '@tanstack/react-router'
import { randomBytes, createHash } from 'node:crypto'
import { getAuthenticatedUser } from '../lib/server/admin-auth'
import { prisma } from '../lib/server/db'
import { googleMapsUrl } from '../lib/maps-location'
import { stageThemeImage } from '../lib/stage-theme'
import { invitationTemplates, sanitizeTemplateSettings } from '../lib/templates'
import {
  parseCustomAnswers,
  parseRsvpQuestions,
  sanitizeRsvpQuestions,
} from '../lib/rsvp-questions'

type StageInput = { id?: string; kind: string; title: string; description?: string; date: string; startTime: string; endTime?: string; venue: string; address?: string; mapsUrl?: string; themeImage?: string; requiresQr?: boolean; usesTables?: boolean; dressCode?: string; decor?: string }

function validQrSelection(stages: StageInput[]) {
  return stages.length > 0 && (!stages.some((stage) => typeof stage.requiresQr === 'boolean') || stages.some((stage) => stage.requiresQr === true))
}

function stagePolicy(stage: StageInput, position: number, stages: StageInput[]) {
  return {
    requiresQr: stage.requiresQr ?? (!stages.some((item) => typeof item.requiresQr === 'boolean') && position === 0),
    usesTables: stage.usesTables === true,
  }
}
type RsvpMode = 'SINGLE' | 'COUPLE' | 'INDIVIDUAL'
type GuestLink = { name: string; number: string; url: string }
const cleanTable = (value: unknown) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 40) || null : null

function getRsvpMode(value?: string): RsvpMode {
  if (value === 'SINGLE') return 'SINGLE'
  if (value === undefined || value === 'INDIVIDUAL') return 'INDIVIDUAL'
  if (value === 'COUPLE') return 'COUPLE'
  throw new Error('Choix du mode RSVP invalide')
}

function createPeopleForGroup(
  names: string[],
  rsvpMode: RsvpMode,
  number: string,
  origin: string,
  links: GuestLink[],
  tables: Array<string | null | undefined> = [],
) {
  if (rsvpMode === 'SINGLE' && names.length !== 1) {
    throw new Error('Une invitation célibataire doit contenir une seule personne')
  }
  if (rsvpMode === 'COUPLE' && names.length !== 2) {
    throw new Error('Un couple doit contenir exactement deux personnes')
  }
  const tokens = names.map(() => randomBytes(32).toString('hex'))
  if (rsvpMode === 'COUPLE') {
    links.push({
      name: `${names[0]} & ${names[1]}`,
      number,
      url: `${origin}/i/${tokens[0]}`,
    })
  } else {
    names.forEach((name, index) => {
      links.push({ name, number, url: `${origin}/i/${tokens[index]}` })
    })
  }
  return names.map((name, index) => ({
    name,
    table: cleanTable(tables[index]),
    tokenHash: createHash('sha256').update(tokens[index]).digest('hex'),
    inviteToken: tokens[index],
  }))
}

export const Route = createFileRoute('/api/admin/events')({
  server: { handlers: {
    GET: async ({ request }) => {
      const user = await getAuthenticatedUser(request)
      if (!user) return Response.json({ error: 'Connexion requise' }, { status: 401 })
      const [events, adminCount] = await Promise.all([
        prisma.event.findMany({ where: { ownerId: user.id }, include: { program: { orderBy: { position: 'asc' } }, groups: { include: { people: { include: { response: true, checkIn: true, attendances: true, seats: true } } } }, invitations: { orderBy: { createdAt: 'asc' }, include: { groups: { include: { people: { include: { response: true, checkIn: true, attendances: true, seats: true } } } } } } } }),
        prisma.user.count({ where: { role: 'ADMIN' } }),
      ])
      return Response.json({
        account: {
          role: user.role,
          isAdmin: user.isAdmin,
          maxEvents: user.maxEvents,
          accessStatus: user.accessStatus,
          manualPaymentStatus: user.manualPaymentStatus,
          manualPaymentNote: user.manualPaymentNote,
          canBootstrapAdmin: adminCount === 0,
        },
        events: events.map((event) => ({
          ...event,
          settings: JSON.parse(event.settings),
          rsvpQuestions: parseRsvpQuestions(event.rsvpQuestions),
          invitations: event.invitations.map((invitation) => ({ ...invitation, settings: JSON.parse(invitation.settings), groups: invitation.groups.map((g) => ({ ...g, people: g.people.map((p) => ({ ...p, response: p.response ? { ...p.response, customAnswers: parseCustomAnswers(p.response.customAnswers) } : null })) })) })),
          groups: event.groups.map((g) => ({
            ...g,
            people: g.people.map((p) => ({
              ...p,
              response: p.response
                ? { ...p.response, customAnswers: parseCustomAnswers(p.response.customAnswers) }
                : null,
            })),
          })),
        })),
      })
    },
    PATCH: async ({ request }) => {
      const user = await getAuthenticatedUser(request)
      if (!user) return Response.json({ error: 'Connexion requise' }, { status: 401 })
      let data: {
        groupId?: string
        personId?: string
        table?: string
        stageTables?: Array<{ stageId: string; label: string }>
        guestEdit?: { personId: string; name: string; groupId: string; newGroupName?: string; seats: Array<{ stageId: string; label: string }> }
        resetGuest?: { personId: string }
        eventId?: string
        eventActive?: boolean
        invitationId?: string
        name?: string
        template?: string
        settings?: Record<string, unknown>
        program?: StageInput[]
        rsvpQuestions?: unknown
        addGuestsToInvitation?: {
          eventId: string
          invitationId: string
          groupId?: string
          groupLabel?: string
          groupNumber?: string
          table?: string
          personTables?: string[]
          rsvpMode?: string
          people: string[]
        }
        regeneratePersonLink?: {
          personId: string
        }
      }
      try { data = await request.json() } catch { return Response.json({ error: 'JSON invalide' }, { status: 400 }) }
      if (data.resetGuest) {
        const person = await prisma.invitedPerson.findFirst({
          where: { id: data.resetGuest.personId, group: { event: { ownerId: user.id } } },
          select: { id: true },
        })
        if (!person) return Response.json({ error: 'Invité introuvable.' }, { status: 404 })
        await prisma.$transaction([
          prisma.stageAttendance.deleteMany({ where: { personId: person.id } }),
          prisma.checkIn.deleteMany({ where: { personId: person.id } }),
          prisma.rSVPResponse.deleteMany({ where: { personId: person.id } }),
        ])
        return Response.json({ ok: true })
      }
      if (data.guestEdit) {
        const edit = data.guestEdit
        if (typeof edit.name !== 'string' || !edit.name.trim() || typeof edit.groupId !== 'string' || !Array.isArray(edit.seats)) {
          return Response.json({ error: 'Nom ou groupe invalide.' }, { status: 400 })
        }
        const person = await prisma.invitedPerson.findFirst({
          where: { id: edit.personId, group: { event: { ownerId: user.id } } },
          include: { group: true },
        })
        if (!person) return Response.json({ error: 'Invité introuvable.' }, { status: 404 })
        const stages = await prisma.eventStage.findMany({ where: { eventId: person.group.eventId, usesTables: true }, select: { id: true } })
        if (edit.seats.some((seat) => !seat || typeof seat.label !== 'string' || !stages.some((stage) => stage.id === seat.stageId))) {
          return Response.json({ error: 'Table invalide pour cette cérémonie.' }, { status: 400 })
        }
        const moving = edit.groupId !== person.groupId
        const converting = moving && edit.groupId === 'convert' && person.group.rsvpMode === 'COUPLE'
        if (moving && person.group.rsvpMode === 'COUPLE' && !converting) {
          return Response.json({ error: 'Le groupe couple ne peut pas être séparé.' }, { status: 400 })
        }
        const newName = typeof edit.newGroupName === 'string' ? edit.newGroupName.trim().slice(0, 120) : ''
        if (moving && edit.groupId === 'new' && !newName) return Response.json({ error: 'Indiquez le nom du groupe.' }, { status: 400 })
        const destination = moving && edit.groupId !== 'new' && !converting ? await prisma.invitationGroup.findFirst({
          where: { id: edit.groupId, eventId: person.group.eventId, invitationId: person.group.invitationId, rsvpMode: 'INDIVIDUAL' },
        }) : null
        if (moving && edit.groupId !== 'new' && !converting && !destination) return Response.json({ error: 'Groupe de destination introuvable.' }, { status: 404 })
        await prisma.$transaction(async (tx) => {
          let groupId = person.groupId
          if (converting) {
            await tx.invitationGroup.update({ where: { id: person.groupId }, data: { rsvpMode: 'INDIVIDUAL' } })
          } else if (moving && edit.groupId === 'new') {
            const count = await tx.invitedPerson.count({ where: { groupId: person.groupId } })
            if (count === 1) {
              await tx.invitationGroup.update({ where: { id: person.groupId }, data: { label: newName, rsvpMode: 'INDIVIDUAL' } })
            } else {
              const group = await tx.invitationGroup.create({ data: {
                eventId: person.group.eventId, invitationId: person.group.invitationId,
                number: `G-${randomBytes(8).toString('hex').toUpperCase()}`, label: newName, rsvpMode: 'INDIVIDUAL', maxGuests: 1,
              } })
              groupId = group.id
            }
          } else if (destination) groupId = destination.id
          await tx.invitedPerson.update({ where: { id: person.id }, data: { name: edit.name.trim().slice(0, 100), groupId } })
          if (groupId !== person.groupId) {
            const remaining = await tx.invitedPerson.count({ where: { groupId: person.groupId } })
            if (!remaining) await tx.invitationGroup.delete({ where: { id: person.groupId } })
            else await tx.invitationGroup.update({ where: { id: person.groupId }, data: { maxGuests: remaining } })
            const total = await tx.invitedPerson.count({ where: { groupId } })
            await tx.invitationGroup.update({ where: { id: groupId }, data: { maxGuests: total } })
          }
          for (const seat of edit.seats) {
            const label = seat.label.trim().replace(/\s+/g, ' ').slice(0, 40)
            if (label) await tx.stageSeat.upsert({
              where: { personId_stageId: { personId: person.id, stageId: seat.stageId } },
              create: { personId: person.id, stageId: seat.stageId, label }, update: { label },
            })
            else await tx.stageSeat.deleteMany({ where: { personId: person.id, stageId: seat.stageId } })
          }
        })
        return Response.json({ ok: true })
      }
      if (data.personId && Array.isArray(data.stageTables)) {
        const person = await prisma.invitedPerson.findFirst({
          where: { id: data.personId, group: { event: { ownerId: user.id } } },
          include: { group: true },
        })
        if (!person) return Response.json({ error: 'Invité introuvable' }, { status: 404 })
        const stages = await prisma.eventStage.findMany({ where: { eventId: person.group.eventId, usesTables: true }, select: { id: true } })
        if (data.stageTables.some((seat) => !seat || typeof seat.label !== 'string' || !stages.some((stage) => stage.id === seat.stageId))) {
          return Response.json({ error: 'Une cérémonie ne dispose pas de tables.' }, { status: 400 })
        }
        const seats = data.stageTables
        await prisma.$transaction(async (tx) => {
          for (const seat of seats) {
            const label = seat.label.trim().slice(0, 40)
            if (label) await tx.stageSeat.upsert({
              where: { personId_stageId: { personId: person.id, stageId: seat.stageId } },
              create: { personId: person.id, stageId: seat.stageId, label }, update: { label },
            })
            else await tx.stageSeat.deleteMany({ where: { personId: person.id, stageId: seat.stageId } })
          }
        })
        return Response.json({ ok: true })
      }
      if (data.eventId && typeof data.eventActive === 'boolean') {
        const event = await prisma.event.findFirst({ where: { id: data.eventId, ownerId: user.id } })
        if (!event) return Response.json({ error: 'Événement introuvable' }, { status: 404 })
        await prisma.event.update({ where: { id: event.id }, data: { isActive: data.eventActive } })
        return Response.json({ ok: true })
      }
      if (data.regeneratePersonLink?.personId) {
        const person = await prisma.invitedPerson.findFirst({
          where: { id: data.regeneratePersonLink.personId, group: { event: { ownerId: user.id } } },
        })
        if (!person) return Response.json({ error: 'Invité introuvable' }, { status: 404 })
        const token = randomBytes(32).toString('hex')
        const tokenHash = createHash('sha256').update(token).digest('hex')
        await prisma.invitedPerson.update({
          where: { id: person.id },
          data: { tokenHash, inviteToken: token },
        })
        const origin = new URL(request.url).origin
        return Response.json({ ok: true, inviteToken: token, url: `${origin}/i/${token}` })
      }
      if (data.addGuestsToInvitation) {
        const payload = data.addGuestsToInvitation
        const event = await prisma.event.findFirst({ where: { id: payload.eventId, ownerId: user.id } })
        if (!event) return Response.json({ error: 'Événement introuvable' }, { status: 404 })
        const invitation = await prisma.invitation.findFirst({ where: { id: payload.invitationId, eventId: event.id } })
        if (!invitation) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        const names = (payload.people ?? []).map((x) => x.trim().slice(0, 100)).filter(Boolean)
        if (!names.length || names.length > 20) {
          return Response.json({ error: 'Ajoutez entre 1 et 20 invité(s)' }, { status: 400 })
        }
        const origin = new URL(request.url).origin
        const links: Array<{ name: string; number: string; url: string }> = []
        if (payload.groupId) {
          const existingGroup = await prisma.invitationGroup.findFirst({
            where: { id: payload.groupId, eventId: event.id, invitationId: invitation.id },
            include: { people: { select: { id: true, name: true, inviteToken: true } } },
          })
          if (!existingGroup) return Response.json({ error: 'Groupe introuvable pour cette invitation' }, { status: 404 })
          if (existingGroup.rsvpMode === 'SINGLE') {
            return Response.json({ error: 'Créez une nouvelle invitation pour ajouter une autre personne.' }, { status: 400 })
          }
          if (existingGroup.rsvpMode === 'COUPLE' && existingGroup.people.length + names.length > 2) {
            return Response.json({ error: 'Un couple ne peut contenir que deux personnes' }, { status: 400 })
          }
          const rsvpMode = getRsvpMode(existingGroup.rsvpMode)
        const peopleData = createPeopleForGroup(
            names,
            'INDIVIDUAL',
            existingGroup.number,
            origin,
            rsvpMode === 'INDIVIDUAL' ? links : [],
            payload.personTables ?? names.map(() => payload.table ?? existingGroup.table),
          ).map((person) => ({ ...person, groupId: existingGroup.id }))
          let sharedToken: string | undefined
          let linkOwnerId: string | undefined
          if (rsvpMode === 'COUPLE') {
            sharedToken = existingGroup.people.find((person) => person.inviteToken)?.inviteToken ?? undefined
            if (!sharedToken) {
              sharedToken = randomBytes(32).toString('hex')
              const linkOwner = existingGroup.people[0]
              if (!linkOwner) return Response.json({ error: 'Groupe couple vide, impossible de générer son lien' }, { status: 409 })
              linkOwnerId = linkOwner.id
            }
            links.push({
              name: [...existingGroup.people.map((person) => person.name), ...names].join(' & '),
              number: existingGroup.number,
              url: `${origin}/i/${sharedToken}`,
            })
          }
          await prisma.$transaction(async (tx) => {
            if (linkOwnerId && sharedToken) {
              await tx.invitedPerson.update({
                where: { id: linkOwnerId },
                data: {
                  tokenHash: createHash('sha256').update(sharedToken).digest('hex'),
                  inviteToken: sharedToken,
                },
              })
            }
            await tx.invitedPerson.createMany({ data: peopleData })
            await tx.invitationGroup.update({
              where: { id: existingGroup.id },
              data: { maxGuests: { increment: peopleData.length } },
            })
          })
          return Response.json({ ok: true, links })
        }
        let rsvpMode: RsvpMode
        try {
          rsvpMode = getRsvpMode(payload.rsvpMode)
          if (rsvpMode === 'SINGLE' && names.length !== 1) throw new Error('Une invitation célibataire contient une seule personne')
          if (rsvpMode === 'INDIVIDUAL' && names.length < 2) throw new Error('Un groupe contient au moins deux personnes')
          if (rsvpMode === 'COUPLE' && names.length !== 2) throw new Error('Un couple doit contenir exactement deux personnes')
        } catch (error) {
          return Response.json({ error: error instanceof Error ? error.message : 'Mode RSVP invalide' }, { status: 400 })
        }
        const groupLabel = payload.groupLabel?.trim().slice(0, 120) || (names.length === 1 ? names[0] : `Groupe (${names.length})`)
        const groupNumber = payload.groupNumber?.trim().slice(0, 40) || `INV-${Date.now().toString().slice(-6)}`
        const peopleData = createPeopleForGroup(names, rsvpMode, groupNumber, origin, links, payload.personTables ?? names.map(() => payload.table))
        try {
          await prisma.invitationGroup.create({
            data: {
              number: groupNumber,
              label: groupLabel,
              rsvpMode,
              table: payload.table?.trim().slice(0, 40) || null,
              maxGuests: peopleData.length,
              eventId: event.id,
              invitationId: invitation.id,
              people: { create: peopleData },
            },
          })
          return Response.json({ ok: true, links })
        } catch (err) {
          return Response.json({ error: err instanceof Error ? err.message : 'Impossible d’ajouter les invités (référence peut-être déjà utilisée).' }, { status: 400 })
        }
      }
      if (data.eventId) {
        if (data.program && !validQrSelection(data.program)) return Response.json({ error: 'Activez le contrôle QR pour au moins une cérémonie.' }, { status: 400 })
        const event = await prisma.event.findFirst({ where: { id: data.eventId, ownerId: user.id } })
        if (!event) return Response.json({ error: 'Événement introuvable' }, { status: 404 })
        if (data.invitationId) {
          const invitation = await prisma.invitation.findFirst({ where: { id: data.invitationId, eventId: event.id } })
          if (!invitation) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
          const selectedTemplate = data.template ? invitationTemplates.find((item) => item.slug === data.template) : invitationTemplates.find((item) => item.slug === invitation.template)
          if (!selectedTemplate) return Response.json({ error: 'Modèle indisponible' }, { status: 400 })
          const settings = sanitizeTemplateSettings(data.settings)
          await prisma.invitation.update({ where: { id: invitation.id }, data: { template: selectedTemplate.slug, settings: JSON.stringify({ ...selectedTemplate.settings, ...settings }) } })
        }
        const nextQuestions = data.rsvpQuestions !== undefined ? JSON.stringify(sanitizeRsvpQuestions(data.rsvpQuestions)) : undefined
        if (data.program && data.program.some((stage) => !stage.title?.trim() || !stage.date || !stage.startTime || !stage.venue?.trim())) return Response.json({ error: 'Chaque étape doit avoir un nom, une date, une heure de début et un lieu' }, { status: 400 })
        await prisma.$transaction(async (tx) => {
          if (nextQuestions !== undefined) await tx.event.update({ where: { id: event.id }, data: { rsvpQuestions: nextQuestions } })
          if (data.program) {
            const oldStages = await tx.eventStage.findMany({ where: { eventId: event.id }, select: { id: true } })
            const retainedIds = new Set(data.program.map((stage) => stage.id).filter((id): id is string => Boolean(id)))
            await tx.eventStage.deleteMany({ where: { eventId: event.id, id: { notIn: [...retainedIds] } } })
            for (const [position, stage] of data.program.entries()) {
              const values = { kind: stage.kind.slice(0, 30), title: stage.title.trim().slice(0, 100), description: stage.description?.slice(0, 500) ?? '', date: stage.date, startTime: stage.startTime, endTime: stage.endTime?.slice(0, 10) ?? '', venue: stage.venue.trim().slice(0, 160), address: stage.address?.slice(0, 250) ?? '', mapsUrl: googleMapsUrl(stage.mapsUrl), themeImage: stageThemeImage(stage.themeImage), ...stagePolicy(stage, position, data.program!), dressCode: stage.dressCode?.slice(0, 120) ?? '', decor: stage.decor?.slice(0, 250) ?? '', position }
              if (stage.id && oldStages.some((old) => old.id === stage.id)) await tx.eventStage.update({ where: { id: stage.id }, data: values })
              else await tx.eventStage.create({ data: { ...values, eventId: event.id, ...(stage.id ? { id: stage.id } : {}) } })
            }
          }
        })
        return Response.json({ ok: true })
      }
      if (data.personId && typeof data.table === 'string') {
        const person = await prisma.invitedPerson.findFirst({ where: { id: data.personId, group: { event: { ownerId: user.id } } } })
        if (!person) return Response.json({ error: 'Invité introuvable' }, { status: 404 })
        await prisma.invitedPerson.update({ where: { id: person.id }, data: { table: cleanTable(data.table) } })
        return Response.json({ ok: true })
      }
      if (!data.groupId || typeof data.table !== 'string') return Response.json({ error: 'Table invalide' }, { status: 400 })
      const group = await prisma.invitationGroup.findFirst({ where: { id: data.groupId, event: { ownerId: user.id } } })
      if (!group) return Response.json({ error: 'Groupe introuvable' }, { status: 404 })
      await prisma.$transaction([
        prisma.invitationGroup.update({ where: { id: group.id }, data: { table: cleanTable(data.table) } }),
        prisma.invitedPerson.updateMany({ where: { groupId: group.id }, data: { table: cleanTable(data.table) } }),
      ])
      return Response.json({ ok: true })
    },
    DELETE: async ({ request }) => {
      const user = await getAuthenticatedUser(request)
      if (!user) return Response.json({ error: 'Connexion requise' }, { status: 401 })

      let data: { eventId?: string; invitationId?: string; personId?: string }
      try {
        data = await request.json()
      } catch {
        return Response.json({ error: 'JSON invalide' }, { status: 400 })
      }

      const targets = [data.eventId, data.invitationId, data.personId].filter(
        (id): id is string => typeof id === 'string' && id.trim().length > 0,
      )
      if (targets.length !== 1) {
        return Response.json({ error: 'Précisez un seul événement, une invitation ou un invité' }, { status: 400 })
      }

      if (data.eventId) {
        const event = await prisma.event.findFirst({
          where: { id: data.eventId, ownerId: user.id },
          select: { id: true },
        })
        if (!event) return Response.json({ error: 'Événement introuvable' }, { status: 404 })
        await prisma.event.delete({ where: { id: event.id } })
        return Response.json({ ok: true })
      }

      if (data.invitationId) {
        const invitation = await prisma.invitation.findFirst({
          where: { id: data.invitationId, event: { ownerId: user.id } },
          select: { id: true },
        })
        if (!invitation) return Response.json({ error: 'Invitation introuvable' }, { status: 404 })
        await prisma.invitation.delete({ where: { id: invitation.id } })
        return Response.json({ ok: true })
      }

      if (!data.personId) {
        return Response.json({ error: 'Invité introuvable' }, { status: 400 })
      }

      const person = await prisma.invitedPerson.findFirst({
        where: { id: data.personId, group: { event: { ownerId: user.id } } },
        select: { id: true, groupId: true },
      })
      if (!person) return Response.json({ error: 'Invité introuvable' }, { status: 404 })

      await prisma.$transaction(async (tx) => {
        const groupSize = await tx.invitedPerson.count({ where: { groupId: person.groupId } })
        if (groupSize <= 1) {
          await tx.invitationGroup.delete({ where: { id: person.groupId } })
          return
        }
        await tx.invitedPerson.delete({ where: { id: person.id } })
        await tx.invitationGroup.update({
          where: { id: person.groupId },
          data: { maxGuests: groupSize - 1 },
        })
      })
      return Response.json({ ok: true })
    },
    POST: async ({ request }) => {
      const user = await getAuthenticatedUser(request)
      if (!user) return Response.json({ error: 'Connexion requise' }, { status: 401 })
      if (user.accessStatus !== 'ACTIVE') {
        return Response.json(
          { error: 'Votre accès organisateur est en attente ou suspendu. Contactez l’administrateur.' },
          { status: 403 },
        )
      }
      let data: { eventId?: string; invitationName?: string; name?: string; slug?: string; eventType?: string; template?: string; settings?: Record<string, unknown>; program?: StageInput[]; rsvpQuestions?: unknown; groups?: Array<{ label: string; number: string; table?: string; personTables?: string[]; rsvpMode?: string; people: string[] }> }
      try { data = await request.json() } catch { return Response.json({ error: 'JSON invalide' }, { status: 400 }) }
      if (data.eventId) {
        const event = await prisma.event.findFirst({ where: { id: data.eventId, ownerId: user.id } })
        if (!event) return Response.json({ error: 'Événement introuvable' }, { status: 404 })
        if (!Array.isArray(data.groups) || !data.groups.length) return Response.json({ error: 'Ajoutez au moins un groupe invité' }, { status: 400 })
        const selectedTemplate = invitationTemplates.find((item) => item.slug === data.template)
        if (!selectedTemplate) return Response.json({ error: 'Modèle indisponible' }, { status: 400 })
        const settings = sanitizeTemplateSettings(data.settings)
        const links: Array<{ name: string; number: string; url: string }> = []
        const origin = new URL(request.url).origin
        try {
          const groups = data.groups.map((group) => {
            const names = (group.people ?? []).map((x) => x.trim().slice(0, 100)).filter(Boolean)
            if (!group.number?.trim() || !group.label?.trim() || !names.length || names.length > 20) throw new Error('Chaque invitation doit avoir un numéro, une désignation et de 1 à 20 invités')
            const rsvpMode = getRsvpMode(group.rsvpMode)
            const people = createPeopleForGroup(names, rsvpMode, group.number, origin, links, group.personTables ?? names.map(() => group.table)
            )
            return { group, people, rsvpMode }
          })
          const invitation = await prisma.$transaction(async (tx) => {
            const created = await tx.invitation.create({ data: { name: data.invitationName?.trim().slice(0, 100) || `Invitation ${Date.now().toString().slice(-4)}`, eventId: event.id, template: selectedTemplate.slug, settings: JSON.stringify({ ...selectedTemplate.settings, ...settings }) } })
            for (const { group, people, rsvpMode } of groups) await tx.invitationGroup.create({ data: { number: group.number.trim().slice(0,40), label: group.label.trim().slice(0,120), table: group.table?.slice(0,40), rsvpMode, maxGuests: people.length, eventId: event.id, invitationId: created.id, people: { create: people } } })
            return created
          })
          return Response.json({ ok: true, invitationId: invitation.id, links }, { status: 201 })
        } catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Création impossible' }, { status: 400 }) }
      }
      if (Array.isArray(data.program) && !validQrSelection(data.program)) return Response.json({ error: 'Activez le contrôle QR pour au moins une cérémonie.' }, { status: 400 })
      if (!data.name?.trim() || !data.slug?.match(/^[a-z0-9-]{3,60}$/) || !Array.isArray(data.groups) || !data.groups.length || !Array.isArray(data.program) || data.program.length < 1 || data.program.length > 50) return Response.json({ error: 'Nom d’événement, adresse, programme (1 à 50 étapes) et groupes requis' }, { status: 400 })
      if (data.program.some((stage) => !stage.title?.trim() || !stage.date || !stage.startTime || !stage.venue?.trim())) return Response.json({ error: 'Chaque étape doit avoir un nom, une date, une heure de début et un lieu' }, { status: 400 })
      const selectedTemplate = invitationTemplates.find((template) => template.slug === data.template) ?? invitationTemplates[0]
      const settings = sanitizeTemplateSettings(data.settings)
      const rsvpQuestions = JSON.stringify(sanitizeRsvpQuestions(data.rsvpQuestions))
      const ownedCount = await prisma.event.count({ where: { ownerId: user.id } })
      if (!user.isAdmin && ownedCount >= user.maxEvents) {
        return Response.json(
          {
            error: `Votre compte est limité à ${user.maxEvents} événement(s). Après votre paiement manuel, demandez à l’administrateur d’augmenter votre quota.`,
          },
          { status: 403 },
        )
      }
      const links: Array<{ name: string; number: string; url: string }> = []
      const origin = new URL(request.url).origin
      try {
        const personRecords = data.groups.map((g) => {
          const names = (g.people ?? []).map((x) => x.trim().slice(0, 100)).filter(Boolean)
          if (!g.number?.trim() || !g.label?.trim() || !names.length || names.length > 20) throw new Error('Chaque invitation doit avoir un numéro, une désignation et de 1 à 20 invités')
          const rsvpMode = getRsvpMode(g.rsvpMode)
          const people = createPeopleForGroup(names, rsvpMode, g.number, origin, links, g.personTables ?? names.map(() => g.table))
          return { group: g, people, rsvpMode }
        })
        const createdRecords = await prisma.$transaction(async (tx) => {
          const event = await tx.event.create({ data: {
            name: data.name!.trim().slice(0, 120), slug: data.slug!, eventType: 'wedding', ownerId: user.id, template: selectedTemplate.slug, settings: JSON.stringify({ ...selectedTemplate.settings, ...settings }), rsvpQuestions,
            program: { create: data.program!.map((stage, position) => ({ kind: stage.kind.slice(0,30), title: stage.title.trim().slice(0,100), description: stage.description?.slice(0,500) ?? '', date: stage.date, startTime: stage.startTime, endTime: stage.endTime?.slice(0,10) ?? '', venue: stage.venue.trim().slice(0,160), address: stage.address?.slice(0,250) ?? '', mapsUrl: googleMapsUrl(stage.mapsUrl), themeImage: stageThemeImage(stage.themeImage), ...stagePolicy(stage, position, data.program!), dressCode: stage.dressCode?.slice(0,120) ?? '', decor: stage.decor?.slice(0,250) ?? '', position })) },
          } })
          const invitation = await tx.invitation.create({ data: { name: 'Invitation principale', template: selectedTemplate.slug, settings: JSON.stringify({ ...selectedTemplate.settings, ...settings }), eventId: event.id } })
          for (const { group, people, rsvpMode } of personRecords) await tx.invitationGroup.create({ data: { number: group.number.trim().slice(0,40), label: group.label.trim().slice(0,120), table: group.table?.slice(0,40), rsvpMode, maxGuests: people.length, eventId: event.id, invitationId: invitation.id, people: { create: people } } })
          return { eventId: event.id, invitationId: invitation.id }
        })
        return Response.json({ ok: true, ...createdRecords, links }, { status: 201 })
      } catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Création impossible' }, { status: 400 }) }
    },
  } },
})
