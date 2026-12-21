import { useRef } from 'react'
import { ArrowRight, CalendarDays, Check, Clock3, Expand, MapPin, X } from 'lucide-react'
import type { SifaRonyStage } from './SifaRonyTemplate'
import { invitationColor } from '../lib/invitation-color'

function displayDate(value?: string) {
  if (!value) return ''
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
}

function PhotoZoom({ src, alt, className, imageClassName }: {
  src: string
  alt: string
  className: string
  imageClassName: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button type="button" aria-label={`Agrandir la photo : ${alt}`} onClick={() => dialog.current?.showModal()} className={`group ${className}`}>
      <img src={src} alt={alt} className={imageClassName} />
      <span className="absolute right-5 top-5 inline-flex rounded-full border border-white/40 bg-black/30 p-2 text-white backdrop-blur-sm transition group-hover:bg-black/50"><Expand size={16}/></span>
    </button>
    <dialog ref={dialog} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close() }} className="m-auto max-h-[94dvh] max-w-[94vw] overflow-hidden rounded-2xl border border-white/15 bg-[#241b18] p-3 text-white shadow-2xl backdrop:bg-black/80">
      <button type="button" aria-label="Fermer la photo" onClick={() => dialog.current?.close()} className="absolute right-4 top-4 z-10 rounded-full bg-black/60 p-2 text-white"><X size={20}/></button>
      <img src={src} alt={alt} className="max-h-[85dvh] max-w-[88vw] rounded-lg object-contain" />
    </dialog>
  </>
}

export function PhotoInvitationHero({
  settings, program, guestName, invitationNumber, invitationLabel, rsvpStatus, onConfirm,
}: {
  settings: Record<string, string>
  program: SifaRonyStage[]
  guestName?: string
  invitationNumber?: string
  invitationLabel?: string
  rsvpStatus?: string
  onConfirm?: () => void
}) {
  const names = settings.coupleNames || settings.eventTitle || 'Les mariés'
  const mainStage = program.find((stage) => stage.kind === 'religious') ?? program[0]
  const date = displayDate(mainStage?.date || settings.eventDateIso) || settings.eventDate || 'Date à préciser'
  const venue = mainStage?.venue || settings.ceremonyVenue || settings.city || 'Lieu à préciser'
  const time = mainStage?.startTime || settings.ceremonyTime
  const accent = invitationColor(settings.accentColor)

  return (
    <section className="mx-auto max-w-5xl px-4 pb-8 sm:px-6">
      <div className="overflow-hidden rounded-[2rem] border bg-[#fffaf1] shadow-[0_24px_65px_-25px_#56372366] md:grid md:grid-cols-[1.05fr_1fr]" style={{ borderColor: `color-mix(in srgb, ${accent} 25%, transparent)` }}>
        <div className="relative min-h-[330px] overflow-hidden bg-[#e7d8c2] sm:min-h-[460px] md:min-h-[550px]">
          {settings.coverImageUrl ? (
            <PhotoZoom src={settings.coverImageUrl} alt={settings.coverImageAlt || `Portrait de ${names}`} className="absolute inset-0 h-full w-full" imageClassName="h-full w-full object-cover object-[50%_28%]" />
          ) : (
            <div className="absolute inset-0 bg-[linear-gradient(145deg,#eadbc4,#c8aa88)]" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241b18]/65 via-transparent to-transparent" />
          <div className="pointer-events-none absolute inset-3 rounded-[1.4rem] border border-white/45" />
          <p className="pointer-events-none absolute bottom-6 left-6 rounded-full border border-white/40 bg-black/20 px-4 py-2 font-serif text-[10px] uppercase tracking-[.24em] text-white backdrop-blur-sm">Portrait du couple</p>
        </div>
        <div className="relative flex flex-col justify-center px-6 py-9 sm:px-10 sm:py-12 lg:px-12">
          <div className="pointer-events-none absolute inset-3 rounded-[1.5rem] border" style={{ borderColor: `color-mix(in srgb, ${accent} 17%, transparent)` }} />
          <div className="relative text-center">
            <p className="font-serif text-[10px] font-semibold uppercase tracking-[.3em]" style={{ color: accent }}>Faire-part de mariage</p>
            <div className="mx-auto my-4 flex max-w-32 items-center gap-2" style={{ color: accent }}><span className="h-px flex-1 bg-current opacity-40"/><span>✦</span><span className="h-px flex-1 bg-current opacity-40"/></div>
            <p className="text-4xl leading-none text-[#302321] sm:text-5xl" style={{ fontFamily: "'Alex Brush', cursive" }}>On se dit oui.</p>
            <h1 className="mt-3 break-words font-serif text-2xl font-medium leading-tight text-[#302321] sm:text-4xl">{names}</h1>
            <p className="mx-auto mt-4 max-w-sm font-serif text-sm italic leading-6 text-[#66574e] sm:text-base">{settings.welcomeText || 'Nous serions heureux de célébrer ce jour avec vous.'}</p>
          </div>
          <div className="relative mt-6 space-y-3 border-t pt-5 text-sm text-[#51443d]" style={{ borderColor: `color-mix(in srgb, ${accent} 22%, transparent)` }}>
            <p className="flex items-start gap-3"><CalendarDays size={18} className="mt-0.5 shrink-0" style={{ color: accent }}/><span className="capitalize">{date}</span></p>
            {time && <p className="flex items-start gap-3"><Clock3 size={18} className="mt-0.5 shrink-0" style={{ color: accent }}/>{time}</p>}
            <p className="flex items-start gap-3"><MapPin size={18} className="mt-0.5 shrink-0" style={{ color: accent }}/><span>{[venue, settings.city].filter(Boolean).join(' · ')}</span></p>
          </div>
          {guestName && (
            <div className="relative mt-6 rounded-2xl p-4 text-center" style={{ background: `color-mix(in srgb, ${accent} 8%, #fffaf1)` }}>
              <p className="font-serif text-[10px] font-semibold uppercase tracking-[.2em]" style={{ color: accent }}>Invitation personnelle {invitationNumber ? `· ${invitationNumber}` : ''}</p>
              <p className="mt-1 break-words font-serif text-xl text-[#302321]">{guestName}</p>
              {invitationLabel && <p className="mt-1 text-xs text-[#66574e]">{invitationLabel}</p>}
              {rsvpStatus === 'accepted' && <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: accent }}><Check size={14}/> Présence confirmée</p>}
              {rsvpStatus === 'declined' && <p className="mt-2 text-xs font-semibold text-[#66574e]">Réponse enregistrée</p>}
              {onConfirm && <button type="button" onClick={onConfirm} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition hover:brightness-90" style={{ backgroundColor: accent }}>{rsvpStatus ? 'Modifier ma réponse' : 'Confirmer ma présence'} <ArrowRight size={16}/></button>}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function PhotoInvitationGallery({ settings, showCover = false }: {
  settings: Record<string, string>
  showCover?: boolean
}) {
  const extraPhotos = Object.keys(settings)
    .filter((key) => /^extraImageUrl[1-6]$/.test(key) && settings[key])
    .sort((a, b) => Number(a.replace('extraImageUrl', '')) - Number(b.replace('extraImageUrl', '')))
    .map((key) => {
      const index = key.replace('extraImageUrl', '')
      return { src: settings[key], alt: settings[`extraImageAlt${index}`] || `Portrait supplémentaire ${index}` }
    })
  if (settings.galleryLayout === 'grid') {
    const photos = [
      { src: settings.coverImageUrl, alt: settings.coverImageAlt || 'Portrait du couple' },
      { src: settings.galleryImageUrl, alt: settings.galleryImageAlt || 'Portrait des mariés' },
      ...extraPhotos,
    ].filter((photo, index, all) => photo.src && all.findIndex((item) => item.src === photo.src) === index)
    if (!photos.length) return null
    return (
      <section aria-label="Galerie des mariés" className="mx-auto max-w-5xl px-4 pb-10 sm:px-6">
        <div className="mb-5 text-center">
          <p className="font-serif text-xs font-semibold uppercase tracking-[.25em] text-[var(--invite-accent)]">Album du couple</p>
          <h2 className="mt-2 font-serif text-3xl text-[#302321]">Nos photos</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          {photos.map((photo) => <PhotoZoom key={photo.src} src={photo.src} alt={photo.alt}
            className="relative block overflow-hidden rounded-2xl border border-[#d9c6b1] bg-[#f4e8d7] shadow-lg"
            imageClassName="aspect-[2/3] h-full w-full object-contain" />)}
        </div>
      </section>
    )
  }
  const additionalPhotos = [
    ...(showCover && settings.coverImageUrl ? [{ src: settings.coverImageUrl, alt: settings.coverImageAlt || 'Portrait du couple' }] : []),
    ...extraPhotos,
  ]
  if (!settings.galleryImageUrl && !additionalPhotos.length) return null
  const accent = invitationColor(settings.accentColor)
  return (
    <section className="mx-auto max-w-5xl px-4 pb-10 sm:px-6">
      {settings.galleryImageUrl && <div className="grid overflow-hidden rounded-[2rem] border bg-[#f4e8d7] shadow-xl md:grid-cols-[.8fr_1fr]" style={{ borderColor: `color-mix(in srgb, ${accent} 20%, transparent)` }}>
        <div className="flex flex-col justify-center px-7 py-8 text-center sm:px-12 md:text-left">
          <p className="font-serif text-[10px] font-semibold uppercase tracking-[.3em]" style={{ color: accent }}>Album du couple</p>
          <h2 className="mt-3 text-4xl leading-none text-[#302321] sm:text-5xl" style={{ fontFamily: "'Alex Brush', cursive" }}>Nos instants</h2>
          <div className="mx-auto mt-4 h-px w-16 md:mx-0" style={{ backgroundColor: accent }}/>
          <p className="mt-4 font-serif text-sm italic leading-6 text-[#66574e]">{settings.coupleNames || 'Les mariés'}</p>
        </div>
        <div className="relative p-3 sm:p-5">
          <PhotoZoom src={settings.galleryImageUrl} alt={settings.galleryImageAlt || 'Deuxième portrait du couple'} className="relative block w-full" imageClassName="mx-auto max-h-[620px] w-full rounded-[1.4rem] object-contain" />
        </div>
      </div>}
      {additionalPhotos.length > 0 && <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5">
        {additionalPhotos.map((photo) => <PhotoZoom key={photo.src} src={photo.src} alt={photo.alt}
          className="relative block overflow-hidden rounded-2xl bg-[#f4e8d7] shadow-lg"
          imageClassName="aspect-[3/4] h-full w-full object-cover object-center" />)}
      </div>}
    </section>
  )
}
