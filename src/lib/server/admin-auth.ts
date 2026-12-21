import { createHmac, timingSafeEqual } from 'node:crypto'
import { auth } from './auth'
import { prisma } from './db'

const PIN_COOKIE_NAME = 'gather_admin_pin'
const PIN_TTL_MS = 8 * 60 * 60 * 1000 // 8 hours

function getSecret() {
  return process.env.BETTER_AUTH_SECRET ?? 'fallback-dev-secret-change-in-production'
}

function signPayload(payload: string) {
  return createHmac('sha256', getSecret()).update(payload).digest('hex')
}

export function verifyAdminPin(pin: string): boolean {
  const expected = (process.env.ADMIN_PIN || '2026').trim()
  if (!/^\d{4}$/.test(pin) || !/^\d{4}$/.test(expected)) return false
  return timingSafeEqual(Buffer.from(pin), Buffer.from(expected))
}

export function createPinCookieHeader(): string {
  const expiresAt = String(Date.now() + PIN_TTL_MS)
  const signature = signPayload(expiresAt)
  const value = `${expiresAt}.${signature}`
  return `${PIN_COOKIE_NAME}=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(PIN_TTL_MS / 1000)}`
}

export function clearPinCookieHeader(): string {
  return `${PIN_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`
}

export function hasValidAdminPin(request: Request): boolean {
  const cookieHeader = request.headers.get('cookie') ?? ''
  const match = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${PIN_COOKIE_NAME}=`))
  if (!match) return false

  const raw = match.slice(PIN_COOKIE_NAME.length + 1)
  const [expiresAt, signature] = raw.split('.')
  if (!expiresAt || !signature) return false

  const expNum = Number(expiresAt)
  if (!Number.isFinite(expNum) || Date.now() > expNum) return false

  const expectedSig = signPayload(expiresAt)
  if (signature.length !== expectedSig.length) return false
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))
}

export async function getAuthenticatedUser(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return null

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      maxEvents: true,
      accessStatus: true,
      manualPaymentStatus: true,
      manualPaymentNote: true,
    },
  })
  if (!user) return null

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const isEnvAdmin = Boolean(adminEmail && user.email.toLowerCase() === adminEmail)
  const effectiveRole = isEnvAdmin ? 'ADMIN' : user.role

  // A suspended or pending organizer must not keep using a still-open session.
  if (effectiveRole !== 'ADMIN' && user.accessStatus !== 'ACTIVE') return null

  return {
    ...user,
    role: effectiveRole,
    isAdmin: effectiveRole === 'ADMIN',
  }
}

export async function isSuperAdminRequest(request: Request): Promise<boolean> {
  if (hasValidAdminPin(request)) return true
  const user = await getAuthenticatedUser(request)
  return Boolean(user?.isAdmin)
}
