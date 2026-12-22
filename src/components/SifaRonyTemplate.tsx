import React, { useState, useEffect, useRef, useCallback } from 'react'
import confetti from 'canvas-confetti'
import {
  DriedFlowerBotanical,
  WeddingRingsIcon,
  ChurchIcon,
  WeddingCakeIcon,
  TownHallIcon,
} from '../components/WeddingIcons'
import {
  Heart,
  MapPin,
  Clock,
  Navigation,
  Calendar,
  Check,
  MessageSquare,
  Sparkles,
  Pause,
  Play,
} from 'lucide-react'
import { FloatingPetals } from '../components/FloatingPetals'
import { DEFAULT_INVITATION_COLOR, invitationColor } from '../lib/invitation-color'
import { PhotoInvitationHero, PhotoInvitationGallery } from './PhotoInvitationDesign'
import { googleMapsUrl, mapsSearchUrl } from '../lib/maps-location'
import { eventDateIso as getEventDateIso, eventPrimaryStage, formatEventDay } from '../lib/event-date'
import { stageLocation } from '../lib/stage-location'

export type SifaRonyStage = {
  id?: string
  kind?: string
  title: string
  date: string
  startTime: string
  endTime?: string
  venue: string
  address?: string
  mapsUrl?: string
  themeImage?: string
  usesTables?: boolean
  table?: string
  dressCode?: string
  decor?: string
  description?: string
}

export type SifaRonyTemplateProps = {
  settings: Record<string, string>
  program: SifaRonyStage[]
  guestName?: string
  invitationNumber?: string
  invitationLabel?: string
  rsvpStatus?: string
  interactiveEnvelope?: boolean
  photoEdition?: boolean
  rsvpSlot?: React.ReactNode
  showRsvp?: boolean
  onConfirm?: () => void
  coverOnly?: boolean
}

function coupleInitials(coupleNames: string) {
  const initials = coupleNames
    .split(/\s*(?:&| et )\s*/i)
    .slice(0, 2)
    .map((name) => name.trim().charAt(0).toUpperCase())
    .filter(Boolean)
  return initials.length ? initials.join(' & ') : 'S & R'
}

function formatEventDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function normalizeEventTime(value?: string) {
  const match = value?.trim().match(/^([01]?\d|2[0-3])(?:h|:)([0-5]\d)(?::[0-5]\d)?$/i)
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : ''
}

/* ═══════════════════════════════════════════════════════════════════════════
   ORCHESTRATEUR PRINCIPAL DU TEMPLATE SIFA & RONY
   ═══════════════════════════════════════════════════════════════════════════ */
export function SifaRonyTemplate({
  settings,
  program,
  guestName,
  invitationNumber,
  invitationLabel,
  rsvpStatus,
  interactiveEnvelope = true,
  photoEdition = false,
  rsvpSlot,
  showRsvp = true,
  onConfirm,
  coverOnly = false,
}: SifaRonyTemplateProps) {
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>(
    interactiveEnvelope ? 'closed' : 'open',
  )
  const [isAutoScrolling, setIsAutoScrolling] = useState(false)
  const invitationRef = useRef<HTMLDivElement>(null)
  const autoScrollRafRef = useRef<number | null>(null)
  const coupleNames = settings.coupleNames || settings.eventTitle || 'Sifa & Rony'
  const accentColor = invitationColor(settings.accentColor)
  const eventDateIso = getEventDateIso(settings, program)
  const eventDate = formatEventDay(eventDateIso) || 'Date à préciser'

  // Gestion du défilement automatique doux et majestueux
  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current) {
      cancelAnimationFrame(autoScrollRafRef.current)
      autoScrollRafRef.current = null
    }
    setIsAutoScrolling(false)
  }, [])

  const startAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current) {
      cancelAnimationFrame(autoScrollRafRef.current)
    }
    setIsAutoScrolling(true)

    const scrollStep = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (window.scrollY >= maxScroll - 2) {
        setIsAutoScrolling(false)
        autoScrollRafRef.current = null
        return
      }
      window.scrollBy({ top: 1.1, behavior: 'auto' })
      autoScrollRafRef.current = requestAnimationFrame(scrollStep)
    }

    autoScrollRafRef.current = requestAnimationFrame(scrollStep)
  }, [])

  // Si l'utilisateur scrolle manuellement (molette, touch), on interrompt le défilement automatique
  useEffect(() => {
    const handleUserInteraction = (e: Event) => {
      // Si l'événement n'est pas déclenché par le défilement auto
      if (e.isTrusted && isAutoScrolling) {
        stopAutoScroll()
      }
    }
    window.addEventListener('wheel', handleUserInteraction, { passive: true })
    window.addEventListener('touchmove', handleUserInteraction, { passive: true })
    return () => {
      window.removeEventListener('wheel', handleUserInteraction)
      window.removeEventListener('touchmove', handleUserInteraction)
      if (autoScrollRafRef.current) cancelAnimationFrame(autoScrollRafRef.current)
    }
  }, [isAutoScrolling, stopAutoScroll])

  const handleEnvelopeClick = () => {
    if (phase !== 'closed') return
    setPhase('opening')

    /* Confettis dorés */
    try {
      confetti({
        particleCount: 90,
        spread: 110,
        origin: { y: 0.45 },
        colors: [accentColor, '#d4af37', '#f5edd6', '#a65b32', '#fff8ee'],
        scalar: 1.15,
        gravity: 0.8,
      })
      setTimeout(() => {
        confetti({
          particleCount: 40,
          angle: 60,
          spread: 50,
          origin: { x: 0, y: 0.5 },
          colors: [accentColor, '#d4af37', '#f5edd6'],
        })
        confetti({
          particleCount: 40,
          angle: 120,
          spread: 50,
          origin: { x: 1, y: 0.5 },
          colors: [accentColor, '#d4af37', '#f5edd6'],
        })
      }, 400)
    } catch {}

    /* Transition → invitation avec défilement automatique */
    setTimeout(() => {
      setPhase('open')
      /* Défile d'abord doucement vers l'invitation */
      setTimeout(() => {
        invitationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        // Démarrage du défilement automatique continu après l'arrivée sur l'invitation
        setTimeout(() => {
          startAutoScroll()
        }, 1200)
      }, 250)
    }, 1600)
  }

  if (coverOnly) {
    return <div className="pt-10" style={{ background: 'linear-gradient(155deg, #faf4ea, #f2e4cc, #e4d4bc)' }}>
      {photoEdition
        ? <PhotoInvitationHero settings={settings} program={program} guestName={guestName} invitationNumber={invitationNumber} invitationLabel={invitationLabel}/>
        : <HeroCard settings={settings} program={program} guestName={guestName} invitationNumber={invitationNumber} invitationLabel={invitationLabel}/>}
    </div>
  }

  return (
    <div
      className="relative overflow-x-hidden"
      style={{
        background:
          'linear-gradient(155deg, #faf4ea 0%, #f2e4cc 40%, #ece0cf 70%, #e4d4bc 100%)',
        minHeight: '100vh',
      }}
    >
      <FloatingPetals />

      {/* ── Scène enveloppe ── */}
      {interactiveEnvelope && (
        <EnvelopeScene
          phase={phase}
          onClick={handleEnvelopeClick}
          coupleNames={coupleNames}
          eventDate={eventDate}
          initials={coupleInitials(coupleNames)}
          year={eventDateIso.slice(0, 4) || eventDate.match(/\b20\d{2}\b/)?.[0] || '—'}
        />
      )}

      {/* ── Invitation (montée douce après ouverture) ── */}
      {phase === 'open' && (
        <div
          ref={invitationRef}
          style={{ animation: 'riseInvitation 1s cubic-bezier(0.16,1,0.3,1) both' }}
        >
          <InvitationPage
            settings={settings}
            program={program}
            photoEdition={photoEdition}
            guestName={guestName}
            invitationNumber={invitationNumber}
            invitationLabel={invitationLabel}
            rsvpStatus={rsvpStatus}
            rsvpSlot={rsvpSlot}
            showRsvp={showRsvp}
            onConfirm={onConfirm}
          />
        </div>
      )}

      {/* ── Contrôle flottant du défilement automatique ── */}
      {interactiveEnvelope && phase === 'open' && (
        <button
          onClick={isAutoScrolling ? stopAutoScroll : startAutoScroll}
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border px-4 py-2.5 font-serif text-xs uppercase tracking-wider shadow-2xl backdrop-blur transition-all duration-300"
          style={{
            background: isAutoScrolling ? accentColor : 'rgba(255,250,244,0.92)',
            border: `1px solid ${isAutoScrolling ? accentColor : `color-mix(in srgb, ${accentColor} 45%, transparent)`}`,
            color: isAutoScrolling ? '#fff' : '#231f20',
            boxShadow: isAutoScrolling
              ? `0 0 0 4px color-mix(in srgb, ${accentColor} 22%, transparent), 0 8px 24px rgba(0,0,0,0.15)`
              : '0 8px 24px rgba(0,0,0,0.1)',
          }}
          title={isAutoScrolling ? 'Mettre en pause le défilement' : 'Activer le défilement automatique'}
        >
          {isAutoScrolling ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4 fill-current" />
          )}
          <span>{isAutoScrolling ? 'Défilement actif' : 'Lecture auto'}</span>
        </button>
      )}

      <style>{`
        @keyframes riseInvitation {
          from { opacity: 0; transform: translateY(40px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0)    scale(1);    }
        }
      `}</style>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCÈNE ENVELOPPE — plein écran, belle perspective
   ═══════════════════════════════════════════════════════════════════════════ */
function EnvelopeScene({
  phase,
  onClick,
  coupleNames,
  eventDate,
  initials,
  year,
}: {
  phase: 'closed' | 'opening' | 'open'
  onClick: () => void
  coupleNames: string
  eventDate: string
  initials: string
  year: string
}) {
  const isOpening = phase === 'opening'
  const isDone    = phase === 'open'

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center px-4 py-16"
      style={{
        /* Reste visible pendant l'ouverture puis disparaît */
        transition: 'opacity 0.8s ease, transform 0.8s ease',
        opacity: isDone ? 0 : 1,
        pointerEvents: isDone ? 'none' : 'auto',
        position: isDone ? 'absolute' : 'relative',
        inset: isDone ? 0 : 'auto',
      }}
    >
      {/* Halo lumineux centré */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
          'radial-gradient(ellipse 70% 55% at 50% 52%, color-mix(in srgb, var(--invite-accent) 13%, transparent) 0%, transparent 70%)',
        }}
      />

      {/* En-tête calligraphique */}
      <div
        className="mb-12 text-center"
        style={{
          transition: 'opacity 0.6s ease, transform 0.6s ease',
          opacity: isOpening ? 0 : 1,
          transform: isOpening ? 'translateY(-18px)' : 'translateY(0)',
        }}
      >
        <p
          className="font-serif uppercase tracking-[0.4em] text-[var(--invite-accent)]"
          style={{ fontSize: '0.72rem' }}
        >
          Vous avez reçu une invitation
        </p>
        <h1
          className="mt-3 text-[#231f20]"
          style={{
            fontFamily: "'Alex Brush', cursive",
            fontSize: 'clamp(3.2rem, 10vw, 6rem)',
            lineHeight: 1,
          }}
        >
          {coupleNames}
        </h1>
        <p className="mt-2 font-serif text-sm tracking-[0.3em] text-[#5e5953]">
          {eventDate}
        </p>

        {/* Séparateur doré */}
        <div className="mx-auto mt-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[var(--invite-accent)]/50" style={{ maxWidth: 80 }} />
          <span className="text-[var(--invite-accent)] text-lg">✦</span>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[var(--invite-accent)]/50" style={{ maxWidth: 80 }} />
        </div>
      </div>

      {/* ── L'ENVELOPPE ── */}
      <div
        className="relative select-none"
        style={{
          width: 'min(500px, 88vw)',
          cursor: isOpening ? 'default' : 'pointer',
          /* Perspective pour le rabat 3D */
          perspective: '1200px',
        }}
        onClick={onClick}
        role="button"
        aria-label="Ouvrir l'invitation"
      >
        {/* Ombre portée sous l'enveloppe */}
        <div
          className="absolute -bottom-4 left-4 right-4 rounded-full"
          style={{
            height: 24,
            background: 'rgba(90,50,10,0.18)',
            filter: 'blur(14px)',
            transition: 'transform 0.5s ease, opacity 0.5s ease',
            transform: isOpening ? 'scaleX(1.1) translateY(4px)' : 'scaleX(1)',
            opacity: isOpening ? 0.3 : 0.6,
          }}
        />

        {/* Corps principal de l'enveloppe */}
        <div
          className="relative rounded-2xl"
          style={{
            paddingBottom: '66%',
            background: 'linear-gradient(170deg, #ede3ce 0%, #dfd1b8 55%, #d4c5a5 100%)',
            border: '1px solid color-mix(in srgb, var(--invite-accent) 40%, transparent)',
            boxShadow:
              '0 2px 0 rgba(255,255,255,0.55) inset, 0 30px 60px rgba(80,45,10,0.22), 0 8px 20px rgba(80,45,10,0.14)',
            transition: 'transform 0.6s cubic-bezier(0.34,1.56,0.64,1)',
            transform: isOpening ? 'scale(1.03) translateY(-6px)' : 'scale(1) translateY(0)',
            overflow: 'hidden',
          }}
        >
          {/* ── Texture fine (grain papier kraft) ── */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'200\' height=\'200\' filter=\'url(%23n)\' opacity=\'0.035\'/%3E%3C/svg%3E")',
              opacity: 0.6,
            }}
          />

          {/* Ligne intérieure décorative */}
          <div
            className="pointer-events-none absolute"
            style={{
              inset: '10px',
              border: '1px solid color-mix(in srgb, var(--invite-accent) 22%, transparent)',
              borderRadius: '14px',
            }}
          />

          {/* ── Rabat GAUCHE ── */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              clipPath: 'polygon(0 0, 47% 54%, 0 100%)',
              background:
                'linear-gradient(92deg, #cfc0a2 0%, #c4b393 50%, #b8a885 100%)',
              opacity: isOpening ? 0.35 : 1,
              transition: 'opacity 0.7s ease',
              zIndex: 2,
            }}
          />
          {/* ── Rabat DROIT ── */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              clipPath: 'polygon(100% 0, 53% 54%, 100% 100%)',
              background:
                'linear-gradient(268deg, #cfc0a2 0%, #c4b393 50%, #b8a885 100%)',
              opacity: isOpening ? 0.35 : 1,
              transition: 'opacity 0.7s ease',
              zIndex: 2,
            }}
          />
          {/* ── Rabat BAS ── */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              clipPath: 'polygon(0 100%, 50% 54%, 100% 100%)',
              background:
                'linear-gradient(2deg, #c9b99a 0%, #d4c4a8 60%, #d8c9b0 100%)',
              opacity: isOpening ? 0.35 : 1,
              transition: 'opacity 0.7s ease',
              zIndex: 2,
            }}
          />

          {/* ── RABAT HAUT — rotation 3D sur axe X ── */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-0"
            style={{
              height: '100%',
              clipPath: 'polygon(0 0, 100% 0, 50% 56%)',
              background:
                'linear-gradient(178deg, #f2e5d0 0%, #e5d4b8 55%, #d8c9a8 100%)',
              zIndex: 20,
              transformOrigin: 'top center',
              transform: isOpening ? 'rotateX(175deg)' : 'rotateX(0deg)',
              transition: 'transform 1.15s cubic-bezier(0.25, 1, 0.35, 1)',
              boxShadow: '0 6px 18px rgba(0,0,0,0.14)',
            }}
          >
            {/* Reflet sur le rabat */}
            <div
              style={{
                position: 'absolute',
                clipPath: 'polygon(0 0, 100% 0, 50% 56%)',
                inset: 0,
                background:
                  'linear-gradient(to bottom, rgba(255,255,255,0.35) 0%, transparent 60%)',
              }}
            />
          </div>

          {/* ── Carton d'invitation qui monte hors de l'enveloppe ── */}
          {isOpening && (
            <div
              className="absolute inset-x-8 rounded-xl flex flex-col items-center justify-center gap-1"
              style={{
                top: '12%',
                bottom: '8%',
                background: 'linear-gradient(170deg, #fdfaf4 0%, #f8f0e0 100%)',
                border: '1px solid color-mix(in srgb, var(--invite-accent) 30%, transparent)',
                boxShadow:
                  '0 2px 0 rgba(255,255,255,0.8) inset, 0 12px 32px rgba(80,45,10,0.18)',
                zIndex: 10,
                animation: 'cardRise 1s 0.45s cubic-bezier(0.16,1,0.3,1) both',
              }}
            >
              <div
                className="pointer-events-none absolute inset-3 rounded-lg"
                style={{ border: '1px solid color-mix(in srgb, var(--invite-accent) 18%, transparent)' }}
              />
              <p
                style={{
                  fontFamily: "'Alex Brush', cursive",
                  fontSize: 'clamp(1.8rem,6vw,2.8rem)',
                  color: '#231f20',
                  lineHeight: 1.1,
                }}
              >
                On se dit oui.
              </p>
              <p className="font-serif text-xs tracking-[0.25em] uppercase text-[var(--invite-accent)] mt-1">
                {coupleNames} • {eventDate}
              </p>
            </div>
          )}

          {/* ── SCEAU DE CIRE ── */}
          <div
            className="absolute left-1/2 top-1/2 z-30"
            style={{
              transition: 'transform 0.55s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s',
              transform: isOpening
                ? 'translate(-50%,-50%) scale(1.35)'
                : 'translate(-50%,-50%) scale(1)',
              opacity: isOpening ? 0 : 1,
            }}
          >
            <WaxSeal initials={initials} year={year} />
          </div>
        </div>

        {/* ── Invite à cliquer ── */}
        {!isOpening && (
          <div
            className="mt-9 flex justify-center"
            style={{ animation: 'breathe 2.8s ease-in-out infinite' }}
          >
            <span
              className="inline-flex items-center gap-2.5 rounded-full border bg-white/75 px-6 py-2.5 font-serif text-sm text-[#231f20] shadow-lg backdrop-blur"
              style={{
                border: '1px solid color-mix(in srgb, var(--invite-accent) 45%, transparent)',
                letterSpacing: '0.12em',
              }}
            >
              <span className="text-[var(--invite-accent)]">✦</span>
              Cliquer pour ouvrir l'invitation
              <span className="text-[var(--invite-accent)]">✦</span>
            </span>
          </div>
        )}
      </div>

      <style>{`
        @keyframes cardRise {
          from { opacity: 0; transform: translateY(28px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0)   scale(1);    }
        }
        @keyframes breathe {
          0%, 100% { transform: translateY(0);   opacity: 1; }
          50%       { transform: translateY(-5px); opacity: 0.85; }
        }
      `}</style>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCEAU DE CIRE
   ═══════════════════════════════════════════════════════════════════════════ */
function WaxSeal({ initials, year }: { initials: string; year: string }) {
  return (
    <div className="group relative" style={{ width: 100, height: 100 }}>
      {/* Ombre du sceau */}
      <div
        className="absolute rounded-full"
        style={{
          inset: '6px 4px -6px 4px',
          background: 'rgba(60,15,10,0.28)',
          filter: 'blur(10px)',
        }}
      />

      {/* Fond du sceau avec dégradé cramoisi */}
      <div
        className="relative flex h-full w-full items-center justify-center rounded-full"
        style={{
          background:
            'radial-gradient(circle at 38% 35%, color-mix(in srgb, var(--invite-accent) 75%, white) 0%, var(--invite-accent) 50%, color-mix(in srgb, var(--invite-accent) 70%, black) 100%)',
          boxShadow:
            '0 0 0 3px color-mix(in srgb, var(--invite-accent) 55%, transparent), 0 0 0 5px color-mix(in srgb, var(--invite-accent) 18%, transparent), inset 0 2px 4px rgba(255,255,255,0.15)',
        }}
      >
        {/* Dents du sceau — polygone SVG */}
        <svg
          className="pointer-events-none absolute inset-0"
          viewBox="0 0 100 100"
          style={{ overflow: 'visible' }}
        >
          {Array.from({ length: 18 }).map((_, i) => {
            const angle = (i * 360) / 18
            const rad = (angle * Math.PI) / 180
            const r1 = 46, r2 = 51
            const x1 = 50 + r1 * Math.cos(rad)
            const y1 = 50 + r1 * Math.sin(rad)
            const x2 = 50 + r2 * Math.cos(rad)
            const y2 = 50 + r2 * Math.sin(rad)
            return (
              <line
                key={i}
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="color-mix(in srgb, var(--invite-accent) 60%, transparent)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )
          })}
          {/* Cercle décoratif interne */}
          <circle
            cx="50" cy="50" r="36"
            fill="none"
            stroke="rgba(240,200,140,0.22)"
            strokeWidth="1.2"
            strokeDasharray="3 4"
          />
          <circle
            cx="50" cy="50" r="28"
            fill="none"
            stroke="rgba(240,200,140,0.18)"
            strokeWidth="0.8"
          />
        </svg>

        {/* Initiales */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          <span
            className="font-serif font-bold tracking-widest"
            style={{ fontSize: '0.9rem', color: '#fbeee0', letterSpacing: '0.18em' }}
          >
            {initials}
          </span>
          <span
            className="font-serif"
            style={{ fontSize: '0.55rem', color: 'rgba(251,238,224,0.7)', letterSpacing: '0.2em', marginTop: 1 }}
          >
            {year}
          </span>
        </div>
      </div>

      {/* Tooltip au survol */}
      <div
        className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full font-serif text-[11px] text-white opacity-0 transition-all group-hover:opacity-100 group-hover:-bottom-10"
        style={{
          background: 'rgba(35,31,32,0.82)',
          padding: '3px 14px',
          letterSpacing: '0.08em',
          backdropFilter: 'blur(4px)',
        }}
      >
        Ouvrir l'invitation
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   PAGE D'INVITATION COMPLÈTE
   ═══════════════════════════════════════════════════════════════════════════ */
function InvitationPage({
  settings,
  program,
  photoEdition,
  guestName,
  invitationNumber,
  invitationLabel,
  rsvpStatus,
  rsvpSlot,
  showRsvp,
  onConfirm,
}: {
  settings: Record<string, string>
  program: SifaRonyStage[]
  photoEdition: boolean
  guestName?: string
  invitationNumber?: string
  invitationLabel?: string
  rsvpStatus?: string
  rsvpSlot?: React.ReactNode
  showRsvp: boolean
  onConfirm?: () => void
}) {
  return (
    <div className="relative z-10 pt-10">
      {photoEdition ? <PhotoInvitationHero
        settings={settings}
        program={program}
        guestName={guestName}
        invitationNumber={invitationNumber}
        invitationLabel={invitationLabel}
        rsvpStatus={rsvpStatus}
        onConfirm={onConfirm}
      /> : <HeroCard
        settings={settings}
        program={program}
        guestName={guestName}
        invitationNumber={invitationNumber}
        invitationLabel={invitationLabel}
        rsvpStatus={rsvpStatus}
        onConfirm={onConfirm}
      />}
      <PhotoInvitationGallery settings={settings} showCover={!photoEdition} />
      <CountdownSection settings={settings} program={program} />
      <ReceptionSection settings={settings} program={program} showRsvp={showRsvp} />
      {showRsvp && (rsvpSlot ? (
        <section className="mx-auto max-w-3xl px-4 py-10">
          <div
            className="rounded-[2rem] p-6 sm:p-10 shadow-2xl"
            style={{
              background: 'linear-gradient(168deg, #fdfaf4 0%, #f5ebd5 100%)',
              border: '1px solid color-mix(in srgb, var(--invite-accent) 28%, transparent)',
              boxShadow: '0 2px 0 rgba(255,255,255,0.6) inset, 0 24px 60px rgba(80,45,10,0.12)',
            }}
          >
            {rsvpSlot}
          </div>
        </section>
      ) : (
        <RsvpSection program={program} settings={settings} />
      ))}
      <WeddingFooter settings={settings} program={program} />
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* HERO — reproduction fidèle du faire-part PDF                               */
/* ─────────────────────────────────────────────────────────────────────────── */
function HeroCard({
  settings,
  program,
  guestName,
  invitationNumber,
  invitationLabel,
  rsvpStatus,
  onConfirm,
}: {
  settings: Record<string, string>
  program: SifaRonyStage[]
  guestName?: string
  invitationNumber?: string
  invitationLabel?: string
  rsvpStatus?: string
  onConfirm?: () => void
}) {
  const title = settings.coupleNames || settings.eventTitle || 'Sifa & Rony'
  const mainStage = eventPrimaryStage(settings, program)
  const eventDateIso = getEventDateIso(settings, program)
  const dateDisplay = formatEventDay(eventDateIso) || 'Date à préciser'
  const cityDisplay = settings.city || 'Lubumbashi, RDC'
  const welcomeDisplay =
    settings.welcomeText ||
    'Ensemble, nous avons choisi de débuter notre aventure. Rejoignez-nous pour célébrer notre amour le jour de notre mariage.'
  const dateParts = eventDateIso
    ? [eventDateIso.slice(8, 10), eventDateIso.slice(5, 7), eventDateIso.slice(2, 4)]
    : ['—', '—', '—']
  const reception = program.find((stage) => stage.kind === 'reception')
  const featuredStage = mainStage ?? reception
  const displayTime = featuredStage?.startTime || settings.ceremonyTime || 'Heure à préciser'
  const location = stageLocation(featuredStage)
  const displayVenue = location.venue || settings.ceremonyVenue || 'Lieu à préciser'
  const displayAddress = location.address || cityDisplay
  return (
    <section className="mx-auto max-w-3xl px-4 pb-10">
      <div
        className="relative overflow-hidden rounded-[2.5rem] p-8 sm:p-14 shadow-2xl"
        style={{
          background: 'linear-gradient(172deg, #fdfaf3 0%, #f8f0de 60%, #f2e5cc 100%)',
          border: '1px solid color-mix(in srgb, var(--invite-accent) 30%, transparent)',
          boxShadow:
            '0 2px 0 rgba(255,255,255,0.7) inset, 0 32px 64px rgba(80,45,10,0.14), 0 8px 20px rgba(80,45,10,0.08)',
        }}
      >
        {/* Doubles bordures intérieures */}
        <div
          className="pointer-events-none absolute"
          style={{ inset: 14, border: '1px solid color-mix(in srgb, var(--invite-accent) 18%, transparent)', borderRadius: '2rem' }}
        />
        <div
          className="pointer-events-none absolute"
          style={{ inset: 22, border: '1px solid color-mix(in srgb, var(--invite-accent) 10%, transparent)', borderRadius: '1.6rem' }}
        />

        <div className="relative z-10">
          {guestName && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--invite-accent)]/35 bg-white/75 px-5 py-3.5 backdrop-blur-xs">
              <div>
                <p className="font-serif text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--invite-accent)]">
                  Invitation personnelle {invitationNumber ? `· ${invitationNumber}` : ''}
                </p>
                <p className="mt-0.5 font-serif text-lg text-[#231f20]">
                  Cher·e <strong>{guestName}</strong>
                  {invitationLabel ? <span className="text-sm text-[#5e5953]"> · {invitationLabel}</span> : null}
                </p>
              </div>
              {rsvpStatus === 'accepted' && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  style={{
                    background: 'color-mix(in srgb, var(--invite-accent) 14%, white)',
                    color: 'var(--invite-accent)',
                  }}
                >
                  <Check className="h-3.5 w-3.5" /> Invitation confirmée
                </span>
              )}
              {rsvpStatus === 'declined' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3.5 py-1.5 text-xs font-semibold text-rose-800">
                  Invitation déclinée
                </span>
              )}
              {onConfirm && (
                <button
                  type="button"
                  onClick={onConfirm}
                  className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-90 sm:w-auto"
                  style={{ backgroundColor: invitationColor(settings.accentColor) }}
                >
                  {rsvpStatus ? 'Modifier ma réponse' : 'Confirmer ma présence'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Illustration botanique */}
          <div className="md:col-span-5 flex justify-center md:justify-start">
            <div
              className="w-44 sm:w-60 max-w-full"
              style={{ animation: 'floatBotanical 9s ease-in-out infinite' }}
            >
              {settings.presentationMode === 'photo' && settings.coverImageUrl ? (
                <img
                  src={settings.coverImageUrl}
                  alt={settings.coverImageAlt || `Photo de ${title}`}
                  className="max-h-64 w-full rounded-2xl object-cover shadow-md"
                />
              ) : (
                <DriedFlowerBotanical className="w-full h-auto drop-shadow-md" />
              )}
            </div>
          </div>

          {/* Texte */}
          <div className="md:col-span-7 flex flex-col gap-6">
            {/* Date verticale */}
            <div className="flex justify-end">
              <div className="flex items-center gap-3">
                <div
                  className="flex flex-col items-center font-serif text-[#231f20] leading-none"
                  style={{ fontSize: 'clamp(1.6rem,4.5vw,2.8rem)' }}
                >
                  {dateParts.map((part, index) => <span key={`${part}-${index}`}>{part}</span>)}
                </div>
                <div style={{ width: 2, height: 108, background: '#231f20' }} />
              </div>
            </div>

            {/* Titre script */}
            <div>
              <h1
                className="text-[#231f20]"
                style={{
                  fontFamily: "'Alex Brush', cursive",
                  fontSize: 'clamp(3.2rem,9vw,5.5rem)',
                  lineHeight: 1,
                }}
              >
                On se dit oui.
              </h1>
              <p
                className="mt-5 font-serif italic text-[#5e5953] leading-relaxed"
                style={{ fontSize: 'clamp(0.9rem,2vw,1.05rem)' }}
              >
                {welcomeDisplay}
              </p>
            </div>

            {/* Lieu & heure */}
            <div className="space-y-2 border-t border-[var(--invite-accent)]/18 pt-5">
              <p className="flex items-center gap-2 font-serif text-lg text-[#231f20]">
                <Clock className="h-4 w-4 text-[var(--invite-accent)]" />à {displayTime}
              </p>
              <p className="flex items-center gap-2 font-serif text-sm text-[#5e5953]">
                <MapPin className="h-4 w-4 text-[var(--invite-accent)]" />
                {[displayVenue, displayAddress].filter(Boolean).join(', ')}
              </p>
            </div>

            {/* Signature */}
            <div>
              <p
                className="font-serif font-bold uppercase text-[#231f20]"
                style={{ fontSize: 'clamp(1rem,2.5vw,1.3rem)', letterSpacing: '0.24em' }}
              >
                {title.toUpperCase()}
              </p>
              <p
                className="font-serif uppercase text-[var(--invite-accent)]"
                style={{ fontSize: '0.65rem', letterSpacing: '0.28em', marginTop: 3 }}
              >
                {cityDisplay} • {dateDisplay}
              </p>
            </div>
          </div>
        </div>

        {/* Familles */}
        <div className="relative z-10 mt-10 border-t border-[var(--invite-accent)]/18 pt-8 text-center">
          <WeddingRingsIcon className="mx-auto mb-3 h-10 w-16 text-[#231f20]" />
          <p className="font-serif text-sm text-[#5e5953] leading-relaxed">
            Nous avons le plaisir de vous convier à célébrer l’union de
          </p>
          <p
            className="mt-2 font-serif font-medium text-[var(--invite-accent)]"
            style={{ fontSize: 'clamp(1rem,3vw,1.4rem)' }}
          >
            {title}
          </p>
        </div>
      </div>

      <style>{`
        @keyframes floatBotanical {
          0%, 100% { transform: translateY(0) rotate(-0.8deg); }
          50%       { transform: translateY(-10px) rotate(0.8deg); }
        }
      `}</style>
    </section>
  )
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* COMPTE À REBOURS                                                            */
/* ─────────────────────────────────────────────────────────────────────────── */
function CountdownSection({
  settings,
  program,
}: {
  settings: Record<string, string>
  program: SifaRonyStage[]
}) {
  const mainStage = eventPrimaryStage(settings, program)
  const iso = getEventDateIso(settings, program)
  const startTime = normalizeEventTime(mainStage ? mainStage.startTime : settings.ceremonyTime)
  const dateValue = new Date(`${iso}T00:00:00.000Z`)
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(iso)
    && !Number.isNaN(dateValue.getTime())
    && dateValue.toISOString().slice(0, 10) === iso
  const targetCandidate = validDate && startTime
    ? new Date(`${iso}T${startTime}:00+02:00`).getTime()
    : Number.NaN
  const targetTimestamp = Number.isFinite(targetCandidate) ? targetCandidate : null
  const calc = () => {
    if (targetTimestamp === null) return { d: 0, h: 0, m: 0, s: 0 }
    const diff = targetTimestamp - Date.now()
    if (diff <= 0) return { d: 0, h: 0, m: 0, s: 0 }
    return {
      d: Math.floor(diff / 86_400_000),
      h: Math.floor((diff % 86_400_000) / 3_600_000),
      m: Math.floor((diff % 3_600_000) / 60_000),
      s: Math.floor((diff % 60_000) / 1000),
    }
  }
  const [t, setT] = useState(calc)
  useEffect(() => {
    if (targetTimestamp === null) return
    setT(calc())
    const id = setInterval(() => setT(calc()), 1000)
    return () => clearInterval(id)
  }, [targetTimestamp])
  if (targetTimestamp === null) return null

  const eventTitle = settings.eventTitle || `Mariage ${settings.coupleNames || 'Sifa & Rony'}`
  const dateDisplay = formatEventDate(iso)
  const compactDate = iso.replace(/-/g, '')
  const calendarTime = (time: string) => `${time.replace(':', '')}00`
  const reception = program.find((stage) => stage.kind === 'reception')
  const endTime = normalizeEventTime(reception?.endTime || settings.receptionTime) || '23:00'
  const details = program
    .map((stage) => `${stage.startTime} ${stage.title} — ${stage.venue}`)
    .join('\n')
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventTitle)}&dates=${compactDate}T${calendarTime(startTime)}Z/${compactDate}T${calendarTime(endTime)}Z&details=${encodeURIComponent(details || settings.welcomeText || '')}&location=${encodeURIComponent(settings.city || '')}`

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <div
        className="relative overflow-hidden rounded-2xl p-8 text-center shadow-xl"
        style={{
          background: 'linear-gradient(168deg, #fdfaf4 0%, #f5ead5 100%)',
          border: '1px solid color-mix(in srgb, var(--invite-accent) 26%, transparent)',
          boxShadow: '0 2px 0 rgba(255,255,255,0.6) inset, 0 20px 48px rgba(80,45,10,0.1)',
        }}
      >
        <p
          className="font-serif uppercase text-[var(--invite-accent)]"
          style={{ fontSize: '0.68rem', letterSpacing: '0.3em' }}
        >
          Le grand jour approche
        </p>
        <h3
          className="mt-2 font-serif font-light text-[#231f20]"
          style={{ fontSize: 'clamp(1.2rem,3vw,1.6rem)' }}
        >
          {dateDisplay}
        </h3>

        <div className="mx-auto mt-7 mb-8 grid grid-cols-4 gap-3 max-w-xs">
          {([['Jours', t.d], ['Heures', t.h], ['Min', t.m], ['Sec', t.s]] as [string, number][]).map(([label, v]) => (
            <div
              key={label}
              className="flex flex-col items-center rounded-xl p-3 shadow-sm"
              style={{
                background: 'rgba(255,255,255,0.85)',
                border: '1px solid color-mix(in srgb, var(--invite-accent) 22%, transparent)',
              }}
            >
              <span
                className="font-serif font-bold text-[#231f20]"
                style={{ fontSize: 'clamp(1.6rem,5vw,2.2rem)', lineHeight: 1 }}
              >
                {String(v).padStart(2, '0')}
              </span>
              <span
                className="mt-1 text-[#5e5953] uppercase"
                style={{ fontSize: '0.58rem', letterSpacing: '0.2em' }}
              >
                {label}
              </span>
            </div>
          ))}
        </div>

        <a
          href={gcal}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full font-serif text-xs uppercase tracking-widest text-white shadow transition hover:scale-105"
          style={{
            background: invitationColor(settings.accentColor),
            border: `1px solid color-mix(in srgb, ${invitationColor(settings.accentColor)} 70%, transparent)`,
            padding: '0.65rem 1.5rem',
            letterSpacing: '0.18em',
          }}
        >
          <Calendar className="h-4 w-4" />
          Ajouter à Google Calendar
        </a>
      </div>
    </section>
  )
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* RÉCEPTIONS                                                                   */
/* ─────────────────────────────────────────────────────────────────────────── */
function ReceptionSection({
  settings,
  program,
  showRsvp,
}: {
  settings: Record<string, string>
  program: SifaRonyStage[]
  showRsvp: boolean
}) {
  const cardStyle = {
    background: 'linear-gradient(162deg, #fdfaf4 0%, #f5ebd5 100%)',
    border: `1px solid color-mix(in srgb, ${invitationColor(settings.accentColor)} 24%, transparent)`,
    boxShadow: '0 2px 0 rgba(255,255,255,0.6) inset, 0 16px 40px rgba(80,45,10,0.1)',
  }
  const mainDate = getEventDateIso(settings, program)

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-10 text-center">
        <p
          className="font-serif uppercase text-[var(--invite-accent)]"
          style={{ fontSize: '0.68rem', letterSpacing: '0.3em' }}
        >
          Programme de la journée
        </p>
        <h2
          className="mt-2 font-serif font-light uppercase text-[#231f20]"
          style={{ fontSize: 'clamp(1.6rem,5vw,2.4rem)', letterSpacing: '0.12em' }}
        >
          {formatEventDay(mainDate) || 'Date à préciser'}
        </h2>
        <div className="mx-auto mt-4 flex items-center justify-center gap-3">
          <div className="h-px w-16 bg-gradient-to-r from-transparent to-[var(--invite-accent)]/50" />
          <span className="text-[var(--invite-accent)]">✦</span>
          <div className="h-px w-16 bg-gradient-to-l from-transparent to-[var(--invite-accent)]/50" />
        </div>
      </div>

      {/* Timeline */}
      <div
        className="relative space-y-8"
        style={{ '--tl-color': `color-mix(in srgb, ${invitationColor(settings.accentColor)} 28%, transparent)` } as React.CSSProperties}
      >
        <div
          className="pointer-events-none absolute"
          style={{
            left: 24, top: 12, bottom: 12, width: 2,
            background: 'linear-gradient(to bottom, transparent, color-mix(in srgb, var(--invite-accent) 35%, transparent) 10%, color-mix(in srgb, var(--invite-accent) 35%, transparent) 90%, transparent)',
          }}
        />

        {program.length > 0 ? (
          program.map((stage, index) => {
            const location = stageLocation(stage)
            const icon =
              stage.kind === 'civil' ? (
                <TownHallIcon className="h-7 w-7 text-[#231f20]" />
              ) : stage.kind === 'religious' ? (
                <ChurchIcon className="h-7 w-7 text-[#231f20]" />
              ) : (
                <WeddingCakeIcon className="h-7 w-7 text-[#231f20]" />
              )
            const dateBadge = stage.date
              ? new Date(`${stage.date}T12:00:00`).toLocaleDateString('fr-FR', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })
              : undefined

            return (
              <TimelineCard
                key={stage.id ?? `${stage.title}-${index}`}
                time={
                  stage.endTime
                    ? `${stage.startTime} – ${stage.endTime}`
                    : stage.startTime || 'Heure à préciser'
                }
                dateBadge={dateBadge}
                step={index + 1}
                icon={icon}
                title={stage.title || 'Étape du programme'}
                place={location.venue || 'Lieu à préciser'}
                landmark={location.address}
                city={settings.city}
                themeBadge={stage.dressCode ? `Tenue : ${stage.dressCode}` : stage.themeImage ? 'Thème' : undefined}
                themeImage={stage.themeImage}
                table={stage.usesTables ? stage.table : undefined}
                note={[stage.decor, stage.description].filter(Boolean).join(' · ')}
                mapsUrl={googleMapsUrl(stage.mapsUrl) || mapsSearchUrl(location.venue, location.address, settings.city)}
                cardStyle={cardStyle}
                accentColor={invitationColor(settings.accentColor)}
              />
            )
          })
        ) : (
          <p className="rounded-2xl border border-dashed border-[var(--invite-accent)]/40 p-6 text-center font-serif text-[#5e5953]">
            Le programme sera bientôt communiqué.
          </p>
        )}
      </div>

      {/* Dress code + Contacts */}
      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="rounded-2xl p-6 shadow-lg flex flex-col justify-between" style={cardStyle}>
          <div>
            <p
              className="font-serif uppercase font-bold text-[var(--invite-accent)] mb-2"
              style={{ fontSize: '0.65rem', letterSpacing: '0.28em' }}
            >
              Tenue souhaitée
            </p>
            <p className="font-serif text-xl sm:text-2xl font-medium text-[#231f20] leading-snug">
              {program.map((stage) => stage.dressCode).find(Boolean) ||
                'Les indications de tenue seront communiquées prochainement.'}
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-[var(--invite-accent)]/15">
            <p className="text-xs text-[#5e5953] font-serif italic">
              {settings.welcomeText || 'Nous serions heureux de célébrer ce jour avec vous.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl p-6 shadow-lg" style={cardStyle}>
          <p
            className="font-serif uppercase font-bold text-[var(--invite-accent)] mb-3"
            style={{ fontSize: '0.65rem', letterSpacing: '0.28em' }}
          >
            Contacts
          </p>
          <p className="rounded-xl px-3 py-2.5 text-center font-serif text-base font-bold text-[#231f20]">
            {settings.contactName || settings.coupleNames || 'Les organisateurs'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 text-sm text-[var(--invite-accent)]">
            {settings.contactPhone && <a className="underline underline-offset-4" href={`tel:${settings.contactPhone.replace(/[^+\d]/g, '')}`}>{settings.contactPhone}</a>}
            {settings.contactEmail && <a className="break-all underline underline-offset-4" href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>}
          </div>
          {showRsvp && <p
            className="mt-2 text-center font-bold uppercase text-[var(--invite-accent)]"
            style={{ fontSize: '0.62rem', letterSpacing: '0.22em' }}
          >
            {settings.rsvpDeadline
              ? `RSVP avant le ${settings.rsvpDeadline}`
              : 'Merci de confirmer votre présence'}
          </p>}
        </div>
      </div>
    </section>
  )
}

function TimelineCard({
  time, dateBadge, step, icon, title, place, landmark, city, themeBadge, themeImage, table, note, mapsUrl, cardStyle, accentColor,
}: {
  time: string; dateBadge?: string; step: number; icon: React.ReactNode; title: string
  place: string; landmark?: string; city?: string; themeBadge?: string; themeImage?: string; table?: string; note: string; mapsUrl: string; cardStyle: React.CSSProperties; accentColor: string
}) {
  const [showThemeModal, setShowThemeModal] = useState(false)

  return (
    <div className="relative pl-16 group">
      <div
        className="absolute left-0 flex h-12 w-12 items-center justify-center rounded-full shadow-md transition-transform group-hover:scale-110"
        style={{
          background: 'linear-gradient(145deg, #fdfaf4, #f0e8d4)',
          border: `2px solid ${accentColor}`,
        }}
      >
        {icon}
      </div>
      <div
        className="rounded-2xl p-6 shadow-lg transition-transform duration-300 group-hover:-translate-y-1"
        style={cardStyle}
      >
        <div className="flex flex-wrap items-center gap-2">
          {dateBadge && (
            <span
              className="inline-block rounded-full bg-[var(--invite-accent)]/15 px-2.5 py-0.5 font-serif text-[10px] font-bold uppercase tracking-wider text-[var(--invite-accent)]"
            >
              {dateBadge}
            </span>
          )}
          <span
            className="font-serif uppercase font-bold text-[var(--invite-accent)]"
            style={{ fontSize: '0.65rem', letterSpacing: '0.28em' }}
          >
            {time} • Étape {step}
          </span>
        </div>
        <h3
          className="mt-1 font-serif text-[#231f20]"
          style={{ fontSize: 'clamp(1.15rem,3vw,1.5rem)' }}
        >
          {title}
        </h3>
        <p className="mt-2 font-serif text-sm font-semibold text-[#231f20]">{place}</p>
        {table && <p className="mt-2 font-serif text-sm font-semibold text-[var(--invite-accent)]">Votre place · {table}</p>}
        {landmark && (
          <p className="mt-0.5 font-serif text-xs font-medium text-[var(--invite-accent)]">
            {landmark}
          </p>
        )}

        {/* Badge Thème si présent (ex: Thème Fluo Tropicale pour le civil) */}
        {themeBadge && (
          <div className="mt-3 rounded-xl border border-[var(--invite-accent)]/25 bg-white/80 p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--invite-accent)]" />
                <span className="font-serif text-xs font-bold text-[#231f20] uppercase tracking-wide">
                  {themeBadge}
                </span>
              </div>
              {themeImage && (
                <button
                  type="button"
                  onClick={() => setShowThemeModal(true)}
                  className="rounded-full bg-[var(--invite-accent)]/10 px-2.5 py-1 font-serif text-[11px] font-semibold text-[var(--invite-accent)] hover:bg-[var(--invite-accent)] hover:text-white transition"
                >
                  Voir la palette ✦
                </button>
              )}
            </div>
            {themeImage && (
              <div
                onClick={() => setShowThemeModal(true)}
                className="mt-2 cursor-pointer overflow-hidden rounded-lg border border-[var(--invite-accent)]/20 transition hover:opacity-95"
              >
                <img
                  src={themeImage}
                  alt={`Photo du thème · ${title}`}
                  className="h-28 w-full object-cover object-top"
                />
              </div>
            )}
          </div>
        )}

        {/* Modal pour afficher la palette en grand */}
        {showThemeModal && themeImage && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setShowThemeModal(false)}
          >
            <div
              className="relative max-h-[90vh] max-w-md overflow-auto rounded-2xl bg-white p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--invite-accent)]/20">
                <h4 className="font-serif text-base font-bold text-[#231f20]">
                  {themeBadge} — Palette de Couleurs
                </h4>
                <button
                  onClick={() => setShowThemeModal(false)}
                  className="h-8 w-8 rounded-full bg-black/5 text-[#231f20] hover:bg-black/10 font-bold"
                >
                  ✕
                </button>
              </div>
              <img
                src={themeImage}
                alt="Thème Mariage Civil - Fluo Tropicale"
                className="mt-3 w-full rounded-xl shadow-md"
              />
            </div>
          </div>
        )}

        {city && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-[#5e5953]">
            <MapPin className="h-3.5 w-3.5 text-[var(--invite-accent)]" />
            {city}
          </p>
        )}
        {note && <p className="mt-2 text-xs text-[#5e5953] italic">{note}</p>}
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 rounded-full font-serif text-xs uppercase tracking-wider transition hover:text-white"
          style={{
            border: '1px solid rgba(35,31,32,0.22)',
            padding: '0.35rem 1rem',
            background: 'rgba(255,255,255,0.7)',
            color: '#231f20',
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = '#231f20'; (e.currentTarget as HTMLElement).style.color = '#fff' }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.7)'; (e.currentTarget as HTMLElement).style.color = '#231f20' }}
        >
          <Navigation className="h-3.5 w-3.5" /> Itinéraire GPS
        </a>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* RSVP                                                                         */
/* ─────────────────────────────────────────────────────────────────────────── */
function RsvpSection({ program, settings }: { program: SifaRonyStage[]; settings: Record<string, string> }) {
  const [name, setName]           = useState('')
  const [phone, setPhone]         = useState('')
  const [attending, setAttending] = useState<'yes' | 'no'>('yes')
  const [events, setEvents]       = useState<Record<string, boolean>>({})
  const [guests, setGuests]       = useState(1)
  const [guestNames, setGuestNames] = useState('')
  const [msg, setMsg]             = useState('')
  const [done, setDone]           = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !phone.trim()) return
    try {
      confetti({ particleCount: 100, spread: 100, origin: { y: 0.65 }, colors: [DEFAULT_INVITATION_COLOR, '#d4af37', '#7f1d1d', '#fff'] })
    } catch {}
    setDone(true)
  }

  const buildWA = () => {
    let t = `*RSVP ${settings.eventTitle || settings.coupleNames || 'Événement'}*\n\n`
    t += `👤 *Nom :* ${name}\n📱 *Tél :* ${phone}\n`
    t += `💌 *Réponse :* ${attending === 'yes' ? '✅ Présent(e) avec joie !' : '❌ Absent(e) avec regrets'}\n`
    if (attending === 'yes') {
      t += `👥 *Invités :* ${guests} personne(s)${guestNames ? ` (${guestNames})` : ''}\n`
      const ev = program.filter((stage, index) => events[stage.id ?? String(index)] !== false)
        .map((stage) => [stage.title, stage.date && formatEventDate(stage.date), stage.startTime, stage.venue].filter(Boolean).join(' · '))
        .join(' + ')
      t += `📍 *Étapes :* ${ev}\n`
    }
    if (msg) t += `💬 *Message :* "${msg}"\n`
    return encodeURIComponent(t)
  }

  const panelStyle: React.CSSProperties = {
    background: 'linear-gradient(172deg, #fdfaf3 0%, #f8f0df 100%)',
    border: '1px solid color-mix(in srgb, var(--invite-accent) 30%, transparent)',
    boxShadow: '0 2px 0 rgba(255,255,255,0.65) inset, 0 32px 64px rgba(80,45,10,0.12)',
  }

  return (
    <section id="rsvp-section" className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-10 text-center">
        <span
          className="inline-block rounded-full font-serif font-bold uppercase text-[var(--invite-accent)]"
          style={{
            background: 'color-mix(in srgb, var(--invite-accent) 8%, transparent)',
            padding: '0.25rem 1.1rem',
            fontSize: '0.62rem',
            letterSpacing: '0.28em',
          }}
        >
          {settings.rsvpDeadline ? `Réponse souhaitée avant le ${settings.rsvpDeadline}` : 'Confirmation de présence'}
        </span>
        <h2
          className="mt-3 font-serif font-light text-[#231f20]"
          style={{ fontSize: 'clamp(1.6rem,5vw,2.4rem)' }}
        >
          Confirmation de Présence
        </h2>
        <div className="mx-auto mt-3 flex items-center justify-center gap-3">
          <div className="h-px w-16 bg-gradient-to-r from-transparent to-[var(--invite-accent)]/50" />
          <span className="text-[var(--invite-accent)]">✦</span>
          <div className="h-px w-16 bg-gradient-to-l from-transparent to-[var(--invite-accent)]/50" />
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-12" style={panelStyle}>
        {done ? (
          <div className="py-8 text-center">
            <div
              className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full"
              style={{ background: 'color-mix(in srgb, var(--invite-accent) 12%, transparent)' }}
            >
              <Check className="h-10 w-10 text-[var(--invite-accent)]" />
            </div>
            <h3 className="font-serif text-2xl text-[#231f20] mb-2">
              {attending === 'yes' ? 'Merci pour votre confirmation !' : 'Merci de nous avoir prévenus'}
            </h3>
            <p className="font-serif text-sm text-[#5e5953] max-w-sm mx-auto mb-8">
              {attending === 'yes'
                ? 'Sifa & Rony seront ravis de vous accueillir le 26 Décembre 2026.'
                : 'Vous serez avec eux dans nos cœurs ce beau jour.'}
            </p>
            <p
              className="font-serif uppercase text-[#5e5953] mb-3"
              style={{ fontSize: '0.65rem', letterSpacing: '0.22em' }}
            >
              Transmettez votre réponse par WhatsApp :
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
              {[
                { num: '243970519974', label: '0970 519 974' },
               
              ].map((c) => (
                <a
                  key={c.num}
                  href={`https://wa.me/${c.num}?text=${buildWA()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl font-serif text-xs font-bold uppercase tracking-wider text-white shadow transition hover:scale-105"
                  style={{ background: 'var(--invite-accent)', padding: '0.75rem 1.25rem', letterSpacing: '0.15em' }}
                >
                  <MessageSquare className="h-4 w-4" />
                  WhatsApp {c.label}
                </a>
              ))}
            </div>
            <button
              onClick={() => setDone(false)}
              className="font-serif text-xs text-[#5e5953] underline hover:text-[#231f20]"
            >
              Modifier ma réponse
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-6">
            <RField label="Nom et Prénom *">
              <input required value={name} onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Sarah Kalonda ou Famille Mukendi" className="rsvp-in" />
            </RField>

            <RField label="Téléphone / WhatsApp *">
              <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                placeholder="+243 970 000 000" className="rsvp-in" />
            </RField>

            <RField label="Serez-vous présent(e) le 26 Décembre 2026 ? *">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                {(['yes', 'no'] as const).map((val) => (
                  <label
                    key={val}
                    className="flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-all"
                    style={{
                      border: attending === val
                        ? '1px solid var(--invite-accent)'
                        : '1px solid rgba(35,31,32,0.12)',
                      background: attending === val
                        ? 'color-mix(in srgb, var(--invite-accent) 8%, transparent)'
                        : 'rgba(255,255,255,0.55)',
                    }}
                  >
                    <input type="radio" name="att" checked={attending === val}
                      onChange={() => setAttending(val)} className="h-4 w-4" />
                    <span className="font-serif text-sm text-[#231f20]">
                      {val === 'yes' ? '✓  Avec joie !' : '✗  Avec regret'}
                    </span>
                  </label>
                ))}
              </div>
            </RField>

            {attending === 'yes' && (
              <>
                <RField label="Présence aux étapes :">
                  <div className="space-y-2">
                    {program.map((stage, index) => {
                      const key = stage.id ?? String(index)
                      const label = [stage.date && formatEventDate(stage.date), stage.startTime, stage.title, stage.venue].filter(Boolean).join(' · ')
                      return (
                      <label key={key} className="flex items-center gap-3 cursor-pointer">
                        <input type="checkbox"
                          checked={events[key] !== false}
                          onChange={(e) => setEvents((ev) => ({ ...ev, [key]: e.target.checked }))}
                          className="h-4 w-4 rounded" />
                        <span className="font-serif text-sm text-[#231f20]">{label}</span>
                      </label>
                      )
                    })}
                  </div>
                </RField>

                <div className="grid grid-cols-2 gap-4">
                  <RField label="Nombre de personnes">
                    <select value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="rsvp-in">
                      {[1,2,3,4,5].map((n) => (
                        <option key={n} value={n}>{n} {n === 1 ? 'personne' : 'personnes'}</option>
                      ))}
                    </select>
                  </RField>
                  <RField label="Accompagnateurs">
                    <input value={guestNames} onChange={(e) => setGuestNames(e.target.value)}
                      placeholder="Optionnel" className="rsvp-in" />
                  </RField>
                </div>
              </>
            )}

            <RField label="Un mot pour les mariés (optionnel)">
              <textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)}
                placeholder="Vos vœux, bénédictions..." className="rsvp-in resize-none" />
            </RField>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-2xl font-serif text-sm uppercase text-white shadow-lg transition hover:scale-[1.01]"
              style={{
                background: 'linear-gradient(135deg, color-mix(in srgb, var(--invite-accent) 72%, white) 0%, var(--invite-accent) 50%, color-mix(in srgb, var(--invite-accent) 78%, black) 100%)',
                padding: '1rem',
                letterSpacing: '0.18em',
                boxShadow: '0 4px 20px color-mix(in srgb, var(--invite-accent) 40%, transparent)',
              }}
            >
              <Heart className="h-4 w-4 fill-white" />
              Valider ma confirmation RSVP
              <Sparkles className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>

      <style>{`
        .rsvp-in {
          width: 100%;
          border: 1px solid color-mix(in srgb, var(--invite-accent) 35%, transparent);
          border-radius: 0.75rem;
          background: rgba(255,255,255,0.82);
          color: #231f20;
          padding: 0.7rem 0.9rem;
          font-family: inherit;
          font-size: 0.95rem;
          outline: none;
          transition: border-color 180ms, box-shadow 180ms;
        }
        .rsvp-in:focus {
          border-color: var(--invite-accent);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--invite-accent) 18%, transparent);
        }
      `}</style>
    </section>
  )
}

function RField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-2 block font-serif text-sm font-semibold text-[#231f20]">{label}</label>
      {children}
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* FOOTER                                                                       */
/* ─────────────────────────────────────────────────────────────────────────── */
function WeddingFooter({
  settings,
  program,
}: {
  settings: Record<string, string>
  program: SifaRonyStage[]
}) {
  const coupleNames = settings.coupleNames || settings.eventTitle || 'Sifa & Rony'
  const eventDate = formatEventDay(getEventDateIso(settings, program)) || 'Date à préciser'
  const location = settings.city || 'Lubumbashi'

  return (
    <footer
      className="border-t px-4 py-14 text-center text-[#5e5953]"
      style={{ borderColor: 'color-mix(in srgb, var(--invite-accent) 20%, transparent)', background: 'rgba(240,228,210,0.5)' }}
    >
      <WeddingRingsIcon className="mx-auto mb-3 h-10 w-16 text-[#231f20]" />
      <h3
        className="font-serif font-light uppercase tracking-wide text-[#231f20]"
        style={{ fontSize: 'clamp(1.1rem,3vw,1.5rem)', letterSpacing: '0.2em' }}
      >
        {coupleNames.toLocaleUpperCase('fr-FR')}
      </h3>
      <p className="mt-2 font-serif italic text-sm">
        « L'amour ne donne rien que lui-même »
      </p>
      <p
        className="mt-4 font-serif uppercase text-[var(--invite-accent)]"
        style={{ fontSize: '0.62rem', letterSpacing: '0.28em' }}
      >
        {eventDate} • {location}
      </p>
    </footer>
  )
}
