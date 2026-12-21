import { createFileRoute } from '@tanstack/react-router'
import { randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { auth } from '../lib/server/auth'
import { isSuperAdminRequest } from '../lib/server/admin-auth'
import { prisma } from '../lib/server/db'

export const Route = createFileRoute('/api/superadmin/organizers')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await isSuperAdminRequest(request))) {
          return Response.json({ error: 'Accès administrateur requis' }, { status: 403 })
        }

        const userId = new URL(request.url).searchParams.get('userId')
        if (userId) {
          const organizer = await prisma.user.findFirst({
            where: { id: userId, role: 'ORGANIZER' },
            select: {
              id: true, name: true, email: true, maxEvents: true, accessStatus: true,
              ownedEvents: { orderBy: { createdAt: 'desc' }, include: { invitations: { select: { id: true, name: true, template: true } }, groups: { include: { people: { include: { response: true, checkIn: true } } } } } },
            },
          })
          if (!organizer) return Response.json({ error: 'Compte organisateur introuvable' }, { status: 404 })
          return Response.json(organizer)
        }

        const organizers = await prisma.user.findMany({
          where: { role: 'ORGANIZER' },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            maxEvents: true,
            accessStatus: true,
            manualPaymentStatus: true,
            manualPaymentNote: true,
            createdAt: true,
            _count: { select: { ownedEvents: true } },
          },
        })

        return Response.json(organizers)
      },

      POST: async ({ request }) => {
        if (!(await isSuperAdminRequest(request))) {
          return Response.json({ error: 'Accès administrateur requis' }, { status: 403 })
        }

        let data: {
          name?: string
          email?: string
          password?: string
          maxEvents?: number
          manualPaymentStatus?: string
          manualPaymentNote?: string
        }
        try {
          data = await request.json()
        } catch {
          return Response.json({ error: 'JSON invalide' }, { status: 400 })
        }

        const name = data.name?.trim().slice(0, 100)
        const email = data.email?.trim().toLowerCase()
        const password = data.password ?? ''
        if (!name || !email || password.length < 8) {
          return Response.json(
            { error: 'Nom, e-mail valide et mot de passe (8 caractères min.) requis' },
            { status: 400 },
          )
        }

        const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
        if (existing) {
          return Response.json(
            { error: 'Un compte existe déjà avec cette adresse e-mail.' },
            { status: 409 },
          )
        }

        try {
          const created = await auth.api.signUpEmail({
            body: { name, email, password },
          })

          const maxEvents = Math.max(1, Math.min(50, Number(data.maxEvents) || 1))
          const paymentStatus = data.manualPaymentStatus === 'UNPAID' ? 'UNPAID' : 'PAID'
          const note = data.manualPaymentNote?.trim().slice(0, 240) ?? ''

          const organizer = await prisma.user.update({
            where: { id: created.user.id },
            data: {
              role: 'ORGANIZER',
              accessStatus: 'ACTIVE',
              maxEvents,
              manualPaymentStatus: paymentStatus,
              manualPaymentNote: note,
            },
            select: {
              id: true,
              name: true,
              email: true,
              maxEvents: true,
              accessStatus: true,
              manualPaymentStatus: true,
              manualPaymentNote: true,
            },
          })

          return Response.json({ ok: true, organizer }, { status: 201 })
        } catch (err) {
          return Response.json(
            { error: err instanceof Error ? err.message : 'Impossible de créer le compte' },
            { status: 400 },
          )
        }
      },

      PATCH: async ({ request }) => {
        if (!(await isSuperAdminRequest(request))) {
          return Response.json({ error: 'Accès administrateur requis' }, { status: 403 })
        }

        let data: {
          userId?: string
          eventId?: string
          eventName?: string
          maxEvents?: number
          accessStatus?: string
          manualPaymentStatus?: string
          manualPaymentNote?: string
          newPassword?: string
        }
        try {
          data = await request.json()
        } catch {
          return Response.json({ error: 'JSON invalide' }, { status: 400 })
        }

        if (!data.userId) {
          return Response.json({ error: 'Identifiant utilisateur requis' }, { status: 400 })
        }

        if (data.eventId) {
          if (!data.eventName?.trim()) return Response.json({ error: 'Nom d’invitation requis' }, { status: 400 })
          const event = await prisma.event.findFirst({ where: { id: data.eventId, ownerId: data.userId } })
          if (!event) return Response.json({ error: 'Invitation introuvable pour cet organisateur' }, { status: 404 })
          await prisma.event.update({ where: { id: event.id }, data: { name: data.eventName.trim().slice(0, 120) } })
          return Response.json({ ok: true })
        }

        const target = await prisma.user.findUnique({ where: { id: data.userId } })
        if (!target || target.role === 'ADMIN') {
          return Response.json({ error: 'Compte organisateur introuvable' }, { status: 404 })
        }

        const updateData: Record<string, unknown> = {}
        if (typeof data.maxEvents === 'number' && Number.isFinite(data.maxEvents)) {
          updateData.maxEvents = Math.max(1, Math.min(100, Math.floor(data.maxEvents)))
        }
        if (data.accessStatus && ['ACTIVE', 'PENDING', 'SUSPENDED'].includes(data.accessStatus)) {
          updateData.accessStatus = data.accessStatus
        }
        if (data.manualPaymentStatus && ['PAID', 'UNPAID'].includes(data.manualPaymentStatus)) {
          updateData.manualPaymentStatus = data.manualPaymentStatus
        }
        if (typeof data.manualPaymentNote === 'string') {
          updateData.manualPaymentNote = data.manualPaymentNote.trim().slice(0, 240)
        }

        if (data.newPassword !== undefined) {
          if (data.newPassword.length < 8 || data.newPassword.length > 128) return Response.json({ error: 'Le mot de passe doit contenir entre 8 et 128 caractères' }, { status: 400 })
          const passwordHash = await hashPassword(data.newPassword)
          const credential = await prisma.account.findFirst({ where: { userId: target.id, providerId: 'credential' } })
          if (credential) await prisma.account.update({ where: { id: credential.id }, data: { password: passwordHash } })
          else await prisma.account.create({ data: { id: randomUUID(), userId: target.id, providerId: 'credential', accountId: target.id, password: passwordHash } })
          await prisma.session.deleteMany({ where: { userId: target.id } })
        }

        const updated = await prisma.user.update({
          where: { id: target.id },
          data: updateData,
          select: {
            id: true,
            name: true,
            email: true,
            maxEvents: true,
            accessStatus: true,
            manualPaymentStatus: true,
            manualPaymentNote: true,
            _count: { select: { ownedEvents: true } },
          },
        })

        if (updated.accessStatus !== 'ACTIVE') {
          await prisma.session.deleteMany({ where: { userId: target.id } })
        }

        return Response.json({ ok: true, organizer: updated })
      },

      DELETE: async ({ request }) => {
        if (!(await isSuperAdminRequest(request))) return Response.json({ error: 'Accès administrateur requis' }, { status: 403 })
        let data: { userId?: string }
        try { data = await request.json() } catch { return Response.json({ error: 'JSON invalide' }, { status: 400 }) }
        if (!data.userId) return Response.json({ error: 'Identifiant utilisateur requis' }, { status: 400 })
        const target = await prisma.user.findFirst({ where: { id: data.userId, role: 'ORGANIZER' }, select: { id: true } })
        if (!target) return Response.json({ error: 'Compte organisateur introuvable' }, { status: 404 })
        await prisma.$transaction(async (tx) => {
          await tx.event.deleteMany({ where: { ownerId: target.id } })
          await tx.user.delete({ where: { id: target.id } })
        })
        return Response.json({ ok: true })
      },
    },
  },
})
