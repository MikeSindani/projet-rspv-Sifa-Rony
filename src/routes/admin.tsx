import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  Lock,
  LogOut,
  Mail,
  Monitor,
  Plus,
  QrCode,
  RefreshCw,
  ScanLine,
  Search,
  Settings,
  Share2,
  Smartphone,
  Sparkles,
  Table2,
  Trash2,
  UserPlus,
  UsersRound,
  Utensils,
  Wine,
} from 'lucide-react'
import { invitationTemplates, type InvitationTemplate } from '../lib/templates'
import { InvitationTemplateRenderer } from '../components/InvitationTemplateRenderer'
import { InvitationOverviewCard, InvitationReadPreview } from '../components/InvitationOverviewCard'
import { StageMapsField } from '../components/StageMapsField'
import { StageAccessOptions } from '../components/StageAccessOptions'
import { GuestEditSidebar, type GuestEditValues } from '../components/GuestEditSidebar'
import { AdminNavigation } from '../components/AdminNavigation'
import { AdminPreferenceSettings, AdminThemeButton, useAdminPreferences } from '../components/AdminPreferences'
import { BrowserNotificationSettings } from '../components/BrowserNotificationSettings'
import { useBrowserNotifications } from '../lib/browser-notifications'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/table'
import { googleMapsUrl } from '../lib/maps-location'
import { eventPrimaryStage, formatEventDay, validEventDate } from '../lib/event-date'
import { isPhotoSetting, PhotoSlot, TemplatePhotoSettings } from '../components/TemplatePhotoSettings'
import QRCode from 'qrcode'
import { RsvpQuestionBuilder } from '../components/RsvpQuestionBuilder'
import { RsvpStatsPanel } from '../components/RsvpStatsPanel'
import { SuperAdminPanel } from '../components/SuperAdminPanel'
import {
  defaultRsvpQuestions,
  type RsvpAnswersMap,
  type RsvpQuestion,
} from '../lib/rsvp-questions'

type AccountMeta = {
  role: string
  isAdmin: boolean
  maxEvents: number
  accessStatus: string
  manualPaymentStatus: string
  manualPaymentNote: string
  canBootstrapAdmin: boolean
}

export const Route = createFileRoute('/admin')({ component: AdminPage })

type LinkInfo = { name: string; number: string; url: string }
type RsvpMode = 'SINGLE' | 'COUPLE' | 'INDIVIDUAL'

function InvitationTypePicker({ value, onChange, name }: {
  value: RsvpMode
  onChange: (value: RsvpMode) => void
  name: string
}) {
  const choices: Array<[RsvpMode, string, string]> = [
    ['SINGLE', 'Célibataire / personne seule', 'Une personne invitée.'],
    ['COUPLE', 'Couple', 'Deux personnes, un lien partagé et deux réponses.'],
    ['INDIVIDUAL', 'Groupe / amis', 'Plusieurs personnes, chacune avec son lien.'],
  ]
  return (
    <fieldset className="grid gap-3 sm:grid-cols-3">
      <legend className="mb-2 text-sm font-semibold text-[#34272a]">Type d’invitation</legend>
      {choices.map(([mode, label, description]) => (
        <label key={mode} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-4 ${value === mode ? 'border-[#9d1a27] bg-[#faf4f5]' : 'border-[#ede6e7] bg-white'}`}>
          <input type="radio" name={name} checked={value === mode} onChange={() => onChange(mode)} />
          <span><b className="block text-sm">{label}</b><span className="mt-1 block text-xs text-[#7b6e71]">{description}</span></span>
        </label>
      ))}
    </fieldset>
  )
}
type Person = {
  id: string
  name: string
  table?: string | null
  inviteToken?: string | null
  response?: {
    status: string
    updatedAt?: string
    customAnswers?: RsvpAnswersMap
    dietaryPreference?: string
    allergies?: string
    drinkPreference?: string
  } | null
  checkIn?: { scannedAt?: string } | null
  attendances?: Array<{ stageId: string; scannedAt: string }>
  seats?: Array<{ stageId: string; label: string }>
}
type Group = { id: string; number: string; label: string; rsvpMode: RsvpMode; table?: string | null; people: Person[] }
type InvitationData = { id: string; name: string; template: string; settings: Record<string, string>; groups: Group[] }
type ProgramStage = {
  id: string
  kind: string
  title: string
  description: string
  date: string
  startTime: string
  endTime: string
  venue: string
  address: string
  mapsUrl?: string
  themeImage?: string
  requiresQr?: boolean
  usesTables?: boolean
  dressCode: string
  decor: string
}
type EventData = {
  id: string
  isActive: boolean
  name: string
  slug: string
  template: string
  settings: Record<string, string>
  rsvpQuestions?: RsvpQuestion[]
  program: ProgramStage[]
  groups: Group[]
  invitations: InvitationData[]
}

const stageSeed = (): ProgramStage[] => [
  {
    id: crypto.randomUUID(),
    kind: 'civil',
    requiresQr: true,
    usesTables: false,
    title: 'Mariage civil à la commune',
    description: '',
    date: '',
    startTime: '',
    endTime: '',
    venue: 'Commune',
    address: '',
    dressCode: '',
    decor: '',
  },
  {
    id: crypto.randomUUID(),
    kind: 'religious',
    requiresQr: false,
    usesTables: false,
    title: 'Cérémonie religieuse',
    description: '',
    date: '',
    startTime: '',
    endTime: '',
    venue: '',
    address: '',
    dressCode: '',
    decor: '',
  },
  {
    id: crypto.randomUUID(),
    kind: 'reception',
    requiresQr: false,
    usesTables: false,
    title: 'Fête et réception',
    description: '',
    date: '',
    startTime: '',
    endTime: '',
    venue: '',
    address: '',
    dressCode: '',
    decor: '',
  },
]

const settingLabels: Record<string, string> = {
  coupleNames: 'Noms des mariés',
  eventTitle: 'Titre du faire-part',
  eventDate: 'Date affichée',
  eventDateIso: 'Date principale affichée sur le faire-part',
  city: 'Ville',
  ceremonyVenue: 'Lieu de cérémonie',
  ceremonyTime: 'Heure de cérémonie',
  receptionVenue: 'Lieu de réception',
  receptionTime: 'Heure de réception',
  rsvpDeadline: 'Date limite RSVP',
  welcomeText: 'Texte d’accueil',
  accentColor: 'Couleur principale',
  contactName: 'Nom de contact',
  contactPhone: 'Téléphone de contact',
  contactEmail: 'E-mail de contact',
  presentationMode: 'Style de couverture',
  coverImageUrl: 'URL de la photo de couverture',
  coverImageAlt: 'Description de la photo',
  galleryImageUrl: 'Photo de la galerie',
  galleryImageAlt: 'Description de la photo de galerie',
}

const button =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#9d1a27] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#7f1724] disabled:cursor-not-allowed disabled:opacity-60'
const softButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#e8dadd] bg-white px-4 py-2.5 text-sm font-semibold text-[#9d1a27] transition hover:bg-[#fbf5f6]'
const field =
  'w-full rounded-xl border border-[#e9dfe1] bg-[#fffdfd] px-3.5 py-2.5 text-sm text-[#2d2426] placeholder:text-[#a99da0] outline-none transition focus:border-[#b34854] focus:bg-white focus:ring-4 focus:ring-[#9d1a27]/10'

function ShareChannels({ name, url }: { name: string; url: string }) {
  const message = `Bonjour ${name}, voici votre invitation personnelle : ${url}`
  const linkClass = 'inline-flex items-center rounded-lg border border-[#e8dadd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#9d1a27] hover:bg-[#f5e8ea]'
  return <>
    <a className={linkClass} href={`mailto:?subject=${encodeURIComponent('Votre invitation')}&body=${encodeURIComponent(message)}`}>E-mail</a>
    <a className={linkClass} href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">WhatsApp</a>
  </>
}

function PhotoSettingInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [error, setError] = useState('')

  async function selectPhoto(file?: File) {
    if (!file) return
    setError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choisissez une image JPG, PNG ou WebP.')
      return
    }
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      const scale = Math.min(1, 1440 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Image indisponible')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      let photo = canvas.toDataURL('image/jpeg', 0.82)
      if (photo.length > 2_000_000) photo = canvas.toDataURL('image/jpeg', 0.6)
      if (photo.length > 2_000_000) throw new Error('Image trop grande')
      onChange(photo)
    } catch {
      setError('Impossible de lire cette photo. Essayez une image plus petite.')
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  return (
    <span className="mt-1.5 block space-y-2 rounded-xl border border-[#e9dfe1] bg-[#fffdfd] p-3">
      {value && <img src={value} alt="Aperçu de la photo" className="h-32 w-full rounded-lg bg-[#f8f1f1] object-contain" />}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void selectPhoto(e.target.files?.[0])} className="block w-full text-xs text-[#5e4348] file:mr-2 file:rounded-lg file:border-0 file:bg-[#f5e8ea] file:px-3 file:py-2 file:font-semibold file:text-[#9d1a27]" />
      <input type="text" value={value.startsWith('data:') ? '' : value} onChange={(e) => onChange(e.target.value)} placeholder="Ou coller l’URL d’une photo" className={`${field} text-xs`} />
      {value && <button type="button" onClick={() => onChange('')} className="text-xs font-semibold text-[#9d1a27]">Retirer la photo</button>}
      {error && <span role="alert" className="block text-xs text-rose-700">{error}</span>}
    </span>
  )
}

function renderSettingInput(
  key: string,
  value: string,
  onChange: (nextValue: string) => void,
) {
  if (key === 'coverImageUrl' || key === 'galleryImageUrl') {
    return <PhotoSettingInput value={value} onChange={onChange} />
  }
  if (key === 'accentColor') {
    return (
      <input
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#9d1a27'}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 h-11 w-full cursor-pointer rounded-xl border border-[#e9dfe1] bg-white p-1.5"
      />
    )
  }
  if (key === 'presentationMode') {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${field} mt-1.5`}>
        <option value="photo">Mode photo</option>
        <option value="classic">Mode classique</option>
      </select>
    )
  }
  if (key === 'welcomeText') {
    return (
      <textarea
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${field} mt-1.5 resize-y`}
        placeholder="Un mot doux pour accueillir vos invités…"
      />
    )
  }
  return (
    <input
      type={key === 'coverImageUrl' ? 'url' : key === 'eventDateIso' ? 'date' : 'text'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${field} mt-1.5`}
      placeholder={key === 'coverImageUrl' ? 'https://exemple.com/photo.jpg' : ''}
    />
  )
}

function settingsForTemplate(template: InvitationTemplate, current: Record<string, string>) {
  const personalText = Object.fromEntries(Object.entries(current).filter(([key]) => key !== 'presentationMode' && !isPhotoSetting(key)))
  return { ...template.settings, ...personalText }
}

function InvitationTemplatePicker({
  selectedSlug,
  settings,
  program,
  guestName,
  onSelect,
  onOpenPreview,
}: {
  selectedSlug: string
  settings: Record<string, string>
  program: ProgramStage[]
  guestName: string
  onSelect: (template: InvitationTemplate) => void
  onOpenPreview: (slug: string) => void
}) {
  return (
    <section aria-label="Choisir un template" className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-[#34272a]">Choisissez votre template</h3>
        <p className="mt-1 text-xs text-[#7b6e71]">
          Sélectionnez une miniature ou ouvrez le modèle en grand pour le voir sur une page entière.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {invitationTemplates.map((template) => {
          const isSelected = selectedSlug === template.slug
          const previewSettings = isSelected ? settings : template.settings
          return (
            <article
              key={template.slug}
              className={`rounded-2xl border bg-white p-3 shadow-xs transition ${
                isSelected ? 'border-[#9d1a27] ring-2 ring-[#9d1a27]/10' : 'border-[#ede6e7]'
              }`}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(template)}
                className="block w-full text-left"
              >
                <div className="relative h-56 overflow-hidden rounded-xl border border-[#ede6e7] bg-[#faf4f5]">
                  {template.slug === 'sifa-rony-photo' && previewSettings.coverImageUrl ? (
                    <div className="flex h-full items-center gap-4 bg-[#f7ecda] p-3">
                      <img src={previewSettings.coverImageUrl} alt="" className="h-full w-[43%] rounded-lg object-cover object-[50%_28%] shadow-md" />
                      <div className="min-w-0 flex-1 text-center">
                        <p className="font-serif text-[9px] uppercase tracking-[.2em]" style={{ color: previewSettings.accentColor }}>Faire-part</p>
                        <p className="mt-2 text-3xl leading-none text-[#302321]" style={{ fontFamily: "'Alex Brush', cursive" }}>On se dit oui.</p>
                        <p className="mt-2 break-words font-serif text-xs font-semibold text-[#302321]">{previewSettings.coupleNames || 'Les mariés'}</p>
                        <div className="mx-auto my-2 h-px w-10 bg-[#9d1a27]/40" />
                        <p className="font-serif text-[10px] text-[#6a6054]">{previewSettings.eventDate}</p>
                        {previewSettings.galleryImageUrl && <img src={previewSettings.galleryImageUrl} alt="" className="mx-auto mt-2 h-12 w-12 rounded-md border-2 border-white object-cover object-[50%_25%] shadow-sm" />}
                      </div>
                    </div>
                  ) : (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-0 origin-top-left"
                    style={{ transform: 'scale(0.25)', width: '400%' }}
                  >
                    <InvitationTemplateRenderer
                      template={template.slug}
                      settings={previewSettings}
                      program={program}
                      guestName={guestName}
                    interactiveEnvelope
                    />
                  </div>
                  )}
                </div>
                <span className="mt-3 block text-sm font-semibold text-[#34272a]">
                  {template.name}
                </span>
                <span className="mt-1 block min-h-10 text-xs leading-5 text-[#7b6e71]">
                  {template.description}
                </span>
              </button>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSelect(template)}
                  disabled={isSelected}
                  className={isSelected ? `${softButton} opacity-70` : softButton}
                >
                  {isSelected ? 'Sélectionné' : 'Choisir'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPreview(template.slug)}
                  className={softButton}
                >
                  <Eye size={14} /> Voir en grand
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function InvitationRsvpPreview({ questions }: { questions: RsvpQuestion[] }) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-serif text-xl text-[#231f20]">Confirmez votre présence</h3>
        <p className="mt-1 text-sm text-[#5e5953]">
          Vos réponses seront enregistrées avec votre invitation personnelle.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <span className="rounded-xl border border-[#b68d40]/35 bg-white/75 px-3 py-2 text-sm">
          Oui, je serai présent(e)
        </span>
        <span className="rounded-xl border border-[#b68d40]/20 bg-white/75 px-3 py-2 text-sm">
          Je ne pourrai pas
        </span>
      </div>
      {questions.map((question) => (
        <div key={question.id} className="rounded-xl border border-[#b68d40]/20 bg-white/75 p-3">
          <p className="text-sm font-semibold text-[#2d251d]">
            {question.label || 'Question RSVP'}
            {question.required && <span className="ml-1 text-[#a65b32]">*</span>}
          </p>
          {question.type === 'single_choice' || question.type === 'multiple_choice' ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {question.options.map((option) => (
                <span key={option} className="rounded-full border border-[#e6dccb] px-3 py-1 text-xs">
                  {option}
                </span>
              ))}
            </div>
          ) : question.type === 'boolean' ? (
            <p className="mt-2 text-xs text-[#6a6054]">Oui · Non</p>
          ) : (
            <div className="mt-2 rounded-lg border border-[#e6dccb] px-3 py-2 text-xs text-[#9a8f81]">
              {question.placeholder || 'Votre réponse…'}
            </div>
          )}
        </div>
      ))}
      <button type="button" className="w-full rounded-xl bg-[#b68d40] p-3 font-semibold text-white">
        Enregistrer ma réponse
      </button>
    </div>
  )
}

function slugifyEventName(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

function AdminPage() {
  const [session, setSession] = useState<{ user: { name: string; email: string } } | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginMode, setLoginMode] = useState<'organizer' | 'pin'>('organizer')
  const [pin, setPin] = useState('')
  const [pinUnlocked, setPinUnlocked] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)

  const [events, setEvents] = useState<EventData[]>([])
  const [accountMeta, setAccountMeta] = useState<AccountMeta | null>(null)
  const [profileName, setProfileName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('')
  const [emailBusy, setEmailBusy] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [mobilePairingQr, setMobilePairingQr] = useState('')
  const [selected, setSelected] = useState('')
  const [selectedInvitationId, setSelectedInvitationId] = useState('')
  const [readPreviewId, setReadPreviewId] = useState('')
  const [selectedPersonId, setSelectedPersonId] = useState('')
  const [editingPersonId, setEditingPersonId] = useState('')
  const [guestFilter, setGuestFilter] = useState<'all' | 'accepted' | 'pending' | 'arrived' | 'declined'>('all')
  const [creatingForEvent, setCreatingForEvent] = useState('')
  const [section, setSection] = useState('Vue générale')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const preferences = useAdminPreferences()
  useEffect(() => {
    setSidebarCollapsed(localStorage.getItem('gather-sidebar-collapsed') === 'true')
  }, [])
  function toggleSidebar() {
    setSidebarCollapsed((previous) => {
      localStorage.setItem('gather-sidebar-collapsed', String(!previous))
      return !previous
    })
  }
  const [notificationReadAt, setNotificationReadAt] = useState(0)
  const [notificationDataReady, setNotificationDataReady] = useState(false)

  const [eventType, setEventType] = useState('wedding')
  const [eventName, setEventName] = useState('')
  const [invitationName, setInvitationName] = useState('')
  const [slug, setSlug] = useState('')
  const [group, setGroup] = useState('')
  const [members, setMembers] = useState<string[]>([''])
  const [rsvpMode, setRsvpMode] = useState<RsvpMode>('SINGLE')
  const [number, setNumber] = useState('INV-001')
  const [links, setLinks] = useState<LinkInfo[]>([])
  const [copiedUrl, setCopiedUrl] = useState('')

  const [template, setTemplate] = useState(invitationTemplates[0].slug)
  const [copySettings, setCopySettings] = useState<Record<string, string>>({
    ...invitationTemplates[0].settings,
  })
  const [program, setProgram] = useState<ProgramStage[]>(stageSeed)
  const [rsvpQuestions, setRsvpQuestions] = useState<RsvpQuestion[]>(defaultRsvpQuestions)
  const [preview, setPreview] = useState(false)
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [templatePreviewReturnSection, setTemplatePreviewReturnSection] = useState('Créer une invitation')
  const [previewTemplateSlug, setPreviewTemplateSlug] = useState(invitationTemplates[0].slug)
  const previewTemplate = invitationTemplates.find((item) => item.slug === previewTemplateSlug) ?? invitationTemplates[0]
  const previewTemplateSettings = previewTemplate.slug === template
    ? copySettings
    : settingsForTemplate(previewTemplate, copySettings)
  const [deleteBusyId, setDeleteBusyId] = useState('')
  const [createBusy, setCreateBusy] = useState(false)
  const [wizardStep, setWizardStep] = useState(1)
  const createFormRef = useRef<HTMLFormElement>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [showAddGuest, setShowAddGuest] = useState(false)
  const [guestTargetInvitationId, setGuestTargetInvitationId] = useState('')
  const [guestTargetGroupId, setGuestTargetGroupId] = useState('')
  const [guestGroupLabel, setGuestGroupLabel] = useState('')
  const [guestNames, setGuestNames] = useState<string[]>([''])
  const [guestRsvpMode, setGuestRsvpMode] = useState<RsvpMode>('SINGLE')
  const [guestBusy, setGuestBusy] = useState(false)
  const [regenBusyId, setRegenBusyId] = useState('')

  useEffect(() => {
    fetch('/api/auth/get-session')
      .then((r) => r.json())
      .then((x) => setSession(x?.user ? x : null))
      .catch(() => {})
    fetch('/api/superadmin/pin')
      .then((r) => (r.ok ? r.json() : { unlocked: false }))
      .then((d: { unlocked?: boolean }) => setPinUnlocked(Boolean(d.unlocked)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (session?.user) {
      setProfileName(session.user.name)
      setNewEmail(session.user.email)
    }
  }, [session?.user.name, session?.user.email])

  const refresh = () =>
    fetch('/api/admin/events')
      .then((r) => (r.ok ? r.json() : null))
      .then((payload: { account?: AccountMeta | null; events?: EventData[] } | null) => {
        if (!payload) return
        const rows = payload.events ?? []
        setAccountMeta(payload.account ?? null)
        setEvents(rows)
        setNotificationDataReady(true)
        setSelected((currentSelected) =>
          rows.some((row) => row.id === currentSelected) ? currentSelected : rows[0]?.id ?? '',
        )
      })
      .catch(() => {})

  function selectTemplate(selectedTemplate: InvitationTemplate) {
    setTemplate(selectedTemplate.slug)
    setCopySettings((currentSettings) => settingsForTemplate(selectedTemplate, currentSettings))
  }

  function primaryStageIndex(stages: ProgramStage[], settings: Record<string, string> = copySettings) {
    const stage = eventPrimaryStage(settings, stages)
    return stage ? stages.indexOf(stage) : 0
  }

  function syncProgramSettings(settings: Record<string, string>, stages: ProgramStage[]) {
    const stage = stages[primaryStageIndex(stages, settings)]
    if (!stage) return settings
    const reception = stages.find((item) => item.kind === 'reception')
    const date = validEventDate(settings.eventDateIso) || validEventDate(stage.date)
    return {
      ...settings,
      eventDateIso: date,
      eventDate: formatEventDay(date),
      ceremonyVenue: stage.venue || '',
      ceremonyTime: stage.startTime ? stage.startTime.replace(':', 'h') : '',
      ...(reception ? { receptionVenue: reception.venue, receptionTime: reception.startTime.replace(':', 'h') } : {}),
    }
  }

  function changeTemplateSetting(key: string, value: string) {
    setCopySettings((settings) => ({
      ...settings, [key]: value,
      ...(key === 'eventDateIso' ? { eventDate: formatEventDay(value) } : {}),
    }))
    if (key === 'eventDateIso') {
      setProgram((stages) => {
        const index = primaryStageIndex(stages)
        return stages.map((stage, position) => position === index ? { ...stage, date: value } : stage)
      })
      return
    }
    if (key === 'receptionVenue' || key === 'receptionTime') {
      const next = key === 'receptionTime' ? value.replace(/h/i, ':') : value
        setProgram((stages) => stages.map((stage) => stage.kind === 'reception'
        ? { ...stage, [key === 'receptionVenue' ? 'venue' : 'startTime']: next, ...(key === 'receptionVenue' ? { mapsUrl: '' } : {}) } : stage))
      return
    }
    const stageKey = key === 'ceremonyVenue' ? 'venue' : key === 'ceremonyTime' ? 'startTime' : null
    if (stageKey) {
      const next = stageKey === 'startTime' ? value.replace(/h/i, ':') : value
      setProgram((stages) => stages.map((stage, index) => index === primaryStageIndex(stages)
        ? { ...stage, [stageKey]: next, ...(stageKey === 'venue' ? { mapsUrl: '' } : {}) } : stage))
    }
  }

  function changeProgramStage(id: string, key: keyof ProgramStage, value: string) {
    if (key === 'date' && validEventDate(value)) {
      setCopySettings((settings) => ({ ...settings, eventDateIso: value, eventDate: formatEventDay(value) }))
    }
    setProgram((stages) => stages.map((item) => item.id === id
      ? { ...item, [key]: value, ...((key === 'venue' || key === 'address') ? { mapsUrl: '' } : {}) }
      : item))
  }

  function renderStageAccess(stage: ProgramStage) {
    return <StageAccessOptions requiresQr={stage.requiresQr} usesTables={stage.usesTables}
      qrLocked={Boolean(stage.requiresQr && program.filter((item) => item.requiresQr).length === 1)}
      onChange={(key, value) => setProgram((stages) => stages.map((item) =>
        item.id === stage.id ? { ...item, [key]: value } : item))} />
  }

  function removeProgramStage(id: string) {
    setProgram((stages) => {
      const remaining = stages.filter((stage) => stage.id !== id)
      if (remaining.length && !remaining.some((stage) => stage.requiresQr)) {
        remaining[0] = { ...remaining[0], requiresQr: true }
      }
      return remaining
    })
  }

  function visibleTemplateSetting(key: string) {
    if (key === 'eventDate') return false
    if (section === 'Créer une invitation' && creatingForEvent &&
      ['eventDateIso', 'ceremonyVenue', 'ceremonyTime', 'receptionVenue', 'receptionTime'].includes(key)) return false
    if (['receptionVenue', 'receptionTime'].includes(key) && !program.some((stage) => stage.kind === 'reception')) return false
    return template !== 'sifa-rony-photo' || !isPhotoSetting(key)
  }


  function openTemplatePreview(slug: string) {
    const selectedTemplate = invitationTemplates.find((item) => item.slug === slug)
    if (!selectedTemplate) {
      setError('Ce template n’est pas disponible.')
      return
    }
    setPreviewTemplateSlug(slug)
    setTemplatePreviewReturnSection(section)
    setSection('Aperçu du template')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteRecord(
    kind: 'event' | 'invitation' | 'person',
    id: string,
    name: string,
  ) {
    const confirmation =
      kind === 'event'
        ? `Supprimer l’événement « ${name} » ainsi que ses invitations, groupes, invités, réponses et arrivées ? Cette action est irréversible.`
        : kind === 'invitation'
          ? `Supprimer l’invitation « ${name} » avec ses groupes, liens, invités et réponses ? L’événement restera en place. Cette action est irréversible.`
          : `Supprimer l’invité « ${name} » ainsi que sa réponse et son arrivée éventuelle ? Cette action est irréversible.`
    if (!window.confirm(confirmation)) return

    setDeleteBusyId(`${kind}:${id}`)
    setError('')
    try {
      const body =
        kind === 'event'
          ? { eventId: id }
          : kind === 'invitation'
            ? { invitationId: id }
            : { personId: id }
      const response = await fetch('/api/admin/events', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(data.error ?? `Suppression impossible (HTTP ${response.status})`)
        return
      }

      if (kind === 'event') setSelected('')
      if (kind === 'invitation' && selectedInvitationId === id) setSelectedInvitationId('')
      setNotice(
        kind === 'event'
          ? 'Événement et données associées supprimés.'
          : kind === 'invitation'
            ? 'Invitation et données associées supprimées.'
            : 'Invité et réponse supprimés.',
      )
      await refresh()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Erreur réseau lors de la suppression.')
    } finally {
      setDeleteBusyId('')
    }
  }

  useEffect(() => {
    setNotificationDataReady(false)
    if (!session) { setEvents([]); return }
    refresh()
    const update = () => { void refresh() }
    const timer = window.setInterval(update, 30000)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [session])

  useEffect(() => {
    if (!session) return
    const openNotifications = () => {
      if (window.location.hash === '#notifications') setSection('Notifications')
    }
    openNotifications()
    window.addEventListener('hashchange', openNotifications)
    return () => window.removeEventListener('hashchange', openNotifications)
  }, [session])

  useEffect(() => {
    if (session?.user.email) setNotificationReadAt(Number(localStorage.getItem(`gather-notifications-read:${session.user.email}`)) || 0)
  }, [session?.user.email])

  function markNotificationsRead() {
    const now = Date.now()
    setNotificationReadAt(now)
    if (session?.user.email) localStorage.setItem(`gather-notifications-read:${session.user.email}`, String(now))
  }

  const current = events.find((e) => e.id === selected) ?? events[0]
  const currentInvitation = current?.invitations.find((invite) => invite.id === selectedInvitationId) ?? current?.invitations[0]
  const readPreviewInvitation = current?.invitations.find((invite) => invite.id === readPreviewId)

  function renderInvitationCard(invite: InvitationData, deletable = false) {
    return <InvitationOverviewCard key={invite.id} invitation={invite} program={current?.program ?? []}
      onOpen={() => { setSelectedInvitationId(invite.id); setSection('Détail invitation') }}
      onPreview={() => setReadPreviewId(invite.id)}
      onDelete={deletable ? () => deleteRecord('invitation', invite.id, invite.name) : undefined}
      deleting={deleteBusyId === `invitation:${invite.id}`}/>
  }

  useEffect(() => {
    if (current) {
      setTemplate(currentInvitation?.template ?? current.template)
      const selectedTemplate = invitationTemplates.find(
        (item) => item.slug === (currentInvitation?.template ?? current.template),
      ) ?? invitationTemplates[0]
      setCopySettings(syncProgramSettings({
        ...selectedTemplate.settings,
        ...(currentInvitation?.settings ?? current.settings),
      }, current.program))
      setProgram(current.program)
      setRsvpQuestions(current.rsvpQuestions ?? [])
    }
  }, [current?.id, currentInvitation?.id])

  useEffect(() => {
    setCopySettings((settings) => syncProgramSettings(settings, program))
  }, [program])

  useEffect(() => {
    if (section === 'Créer une invitation' && creatingForEvent && current?.id === creatingForEvent) {
      setTemplate(current.template)
      setCopySettings(syncProgramSettings({ ...current.settings }, current.program))
    }
  }, [section, creatingForEvent])

  const people = useMemo(
    () => current?.groups.flatMap((g) => g.people.map((p) => ({ ...p, group: g }))) ?? [],
    [current],
  )
  const notifications = useMemo(() => events.flatMap((event) => event.groups.flatMap((group) =>
    group.people.flatMap((person) => {
      const entries: Array<{ id: string; eventId: string; eventName: string; personId: string; name: string; title: string; date: string }> = []
      const base = { eventId: event.id, eventName: event.name, personId: person.id, name: person.name }
      if (person.response?.updatedAt && ['accepted', 'declined'].includes(person.response.status)) {
        entries.push({ ...base, id: `rsvp:${person.id}:${person.response.updatedAt}`, title: person.response.status === 'accepted' ? 'Présence confirmée' : 'Invitation déclinée', date: person.response.updatedAt })
      }
      for (const attendance of person.attendances ?? []) {
        const stage = event.program.find((item) => item.id === attendance.stageId)
        entries.push({ ...base, id: `arrival:${person.id}:${attendance.stageId}`, title: `Arrivée · ${stage?.title || 'Cérémonie'}`, date: attendance.scannedAt })
      }
      if (person.checkIn?.scannedAt && !person.attendances?.length) {
        entries.push({ ...base, id: `arrival:${person.id}`, title: 'Arrivée à l’événement', date: person.checkIn.scannedAt })
      }
      return entries
    }),
  )).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), [events])
  const unreadNotifications = notifications.filter((item) => Date.parse(item.date) > notificationReadAt).length
  const browserNotifications = useBrowserNotifications(session?.user.email, notifications, notificationDataReady)
  const yes = people.filter((p) => p.response?.status === 'accepted')
  const arrived = people.filter((p) => p.checkIn)
  const pending = people.filter((p) => !p.response)
  const selectedPerson = people.find((person) => person.id === selectedPersonId)
  const editingPerson = people.find((person) => person.id === editingPersonId)
  const editingGroups = current?.invitations.find((invite) => invite.groups.some((group) => group.id === editingPerson?.group.id))?.groups ?? []
  const seatOptions = people.flatMap((person) => person.seats ?? [])

  function renderStageTables(person: Person) {
    return <button type="button" onClick={() => setEditingPersonId(person.id)}
      className="rounded-lg border border-[#eadfe1] px-3 py-2 text-left text-xs font-semibold text-[#8d2834]">
      {person.seats?.length ? person.seats.map((seat) => {
        const stage = current?.program.find((item) => item.id === seat.stageId)
        return stage?.usesTables ? `${stage.title} : ${seat.label}` : ''
      }).filter(Boolean).join(' · ') || 'Modifier les tables' : 'Modifier les tables'}
    </button>
  }

  async function saveGuest(personId: string, values: GuestEditValues) {
    const response = await fetch('/api/admin/events', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestEdit: { personId, ...values } }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error ?? 'Impossible de modifier cet invité.')
    setNotice('Invité mis à jour.')
    await refresh()
  }

  async function resetGuest(personId: string) {
    const response = await fetch('/api/admin/events', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetGuest: { personId } }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error ?? 'Réinitialisation impossible.')
    setNotice('Invitation réinitialisée. La personne peut répondre à nouveau.')
    await refresh()
  }
  const filtered = people.filter((p) => {
    const matchesStatus = guestFilter === 'all'
      || (guestFilter === 'accepted' && p.response?.status === 'accepted')
      || (guestFilter === 'declined' && p.response?.status === 'declined')
      || (guestFilter === 'pending' && !p.response)
      || (guestFilter === 'arrived' && Boolean(p.checkIn))
    return matchesStatus && `${p.name} ${p.group.label} ${p.group.number}`.toLowerCase().includes(query.toLowerCase())
  })

  function openGuestList(filter: typeof guestFilter = 'all') {
    setGuestFilter(filter)
    setQuery('')
    setSection('Invités')
  }

  async function account(e: FormEvent) {
    e.preventDefault()
    setError('')
    setAuthBusy(true)
    try {
      const r = await fetch('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const d = await r.json()
      if (!r.ok) {
        setError(d.message ?? 'Identifiants invalides')
      } else {
        setSession({ user: d.user })
        setNotice('Bienvenue dans votre espace organisateur')
      }
    } catch {
      setError('Connexion au serveur impossible. Réessayez.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function submitPin(e: FormEvent) {
    e.preventDefault()
    setError('')
    setAuthBusy(true)
    try {
      const r = await fetch('/api/superadmin/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      })
      const d = await r.json()
      if (!r.ok) {
        setError(d.error ?? 'Code PIN incorrect')
      } else {
        setPinUnlocked(true)
        setPin('')
      }
    } catch {
      setError('Connexion au serveur impossible. Réessayez.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function lockAdminPin() {
    await fetch('/api/superadmin/pin', { method: 'DELETE' }).catch(() => {})
    setPinUnlocked(false)
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!creatingForEvent && !program.some((stage) => stage.requiresQr)) {
      setError('Activez le contrôle QR pour au moins une cérémonie.')
      return
    }
    if (program.some((stage) => stage.mapsUrl && !googleMapsUrl(stage.mapsUrl))) {
      setError('Vérifiez les liens Google Maps du programme.')
      return
    }
    const count = members.filter((name) => name.trim()).length
    if ((rsvpMode === 'SINGLE' && count !== 1) || (rsvpMode === 'INDIVIDUAL' && count < 2)) {
      setError(rsvpMode === 'SINGLE' ? 'Une invitation célibataire contient une seule personne.' : 'Un groupe doit contenir au moins deux personnes.')
      setWizardStep(creatingForEvent ? 3 : 4)
      return
    }
    if (rsvpMode === 'COUPLE' && members.filter((name) => name.trim()).length !== 2) {
      setError('Pour le mode couple, indiquez exactement les noms des deux personnes.')
      setWizardStep(creatingForEvent ? 3 : 4)
      return
    }
    setCreateBusy(true)
    try {
      const r = await fetch('/api/admin/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(creatingForEvent ? { eventId: creatingForEvent, invitationName } : { name: eventName, slug }),
          eventType,
          template,
          settings: copySettings,
          ...(!creatingForEvent ? { program, rsvpQuestions } : {}),
          groups: [{
            number, label: group, rsvpMode,
            people: members.filter((name) => name.trim()).map((name) => name.trim()),
          }],
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) {
        setError(d.error ?? d.message ?? `Échec de la création (HTTP ${r.status})`)
      } else {
        setLinks(d.links)
        if (d.eventId) setSelected(d.eventId)
        if (d.invitationId) setSelectedInvitationId(d.invitationId)
        setNotice(creatingForEvent
          ? rsvpMode === 'COUPLE'
            ? 'Le couple partage un lien et dispose de deux formulaires RSVP individuels.'
            : 'La nouvelle invitation et ses liens RSVP individuels sont prêts.'
          : rsvpMode === 'COUPLE'
            ? 'L’événement et son invitation de couple sont prêts avec un lien partagé et deux réponses individuelles.'
            : 'L’événement et sa première invitation sont prêts avec un lien par personne.')
        await refresh()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur réseau lors de la création.')
    } finally {
      setCreateBusy(false)
    }
  }

  const wizardStepCount = creatingForEvent ? 3 : 5

  function continueCreation() {
    setError('')
    const count = members.filter((name) => name.trim()).length
    if (wizardStep === (creatingForEvent ? 3 : 4) && ((rsvpMode === 'SINGLE' && count !== 1) || (rsvpMode === 'INDIVIDUAL' && count < 2))) {
      setError(rsvpMode === 'SINGLE' ? 'Indiquez une seule personne.' : 'Ajoutez au moins deux personnes au groupe.')
      return
    }
    if (wizardStep === (creatingForEvent ? 3 : 4) && rsvpMode === 'COUPLE' && members.filter((name) => name.trim()).length !== 2) {
      setError('Pour le mode couple, indiquez exactement les noms des deux personnes.')
      return
    }
    if (!creatingForEvent && wizardStep === 3 && program.some((stage) => !stage.title.trim() || !stage.date || !stage.startTime || !stage.venue.trim())) {
      setError('Complète le nom, la date, l’heure de début et le lieu de chaque étape du programme.')
      return
    }
    if (!creatingForEvent && wizardStep === 3 && !program.some((stage) => stage.requiresQr)) {
      setError('Activez le contrôle QR pour au moins une cérémonie.')
      return
    }
    const panel = createFormRef.current?.querySelector<HTMLElement>(`[data-create-step="${wizardStep}"]`)
    const invalid = panel?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input:invalid, select:invalid, textarea:invalid')
    if (invalid) {
      invalid.reportValidity()
      return
    }
    setWizardStep((step) => Math.min(wizardStepCount, step + 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function getPersonUrl(inviteToken: string) {
    return `${window.location.origin}/i/${inviteToken}`
  }

  function getGroupInviteToken(person: Person, guestGroup: Group) {
    if (guestGroup.rsvpMode !== 'COUPLE') return person.inviteToken ?? null
    return guestGroup.people.find((member) => member.inviteToken)?.inviteToken ?? person.inviteToken ?? null
  }

  async function copyGuestLink(url: string) {
    await navigator.clipboard.writeText(url).catch(() => {})
    setCopiedUrl(url)
    setNotice('Lien d’invitation copié dans le presse-papier.')
    setTimeout(() => setCopiedUrl(''), 2000)
  }

  async function shareGuestLink(name: string, url: string) {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Invitation · ${current?.name ?? 'Événement'}`,
          text: `Bonjour ${name}, voici votre invitation personnelle :`,
          url,
        })
        return
      } catch {
        // Fallback to copy if user cancels or share fails
      }
    }
    await copyGuestLink(url)
  }

  async function setEventActive(eventId: string, active: boolean) {
    setError('')
    try {
      const response = await fetch('/api/admin/events', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, eventActive: active }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error ?? 'Modification impossible')
      setNotice(active ? 'Événement réactivé.' : 'Événement désactivé.')
      await refresh()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Modification impossible')
    }
  }

  async function regeneratePersonLink(personId: string) {
    setError('')
    setRegenBusyId(personId)
    try {
      const r = await fetch('/api/admin/events', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regeneratePersonLink: { personId } }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) {
        setError(d.error ?? 'Impossible de générer le lien.')
      } else {
        setNotice('Lien d’invitation généré.')
        await refresh()
      }
    } catch {
      setError('Erreur réseau lors de la génération du lien.')
    } finally {
      setRegenBusyId('')
    }
  }

  function removeGuestName(index: number) {
    setGuestNames((names) => names.filter((_, i) => i !== index))
  }

  async function addGuestsToExistingInvitation(e: FormEvent, invitationIdOverride?: string) {
    e.preventDefault()
    if (!current) return
    const targetInvId = invitationIdOverride || guestTargetInvitationId || currentInvitation?.id || current.invitations[0]?.id
    if (!targetInvId) {
      setError('Sélectionnez une invitation.')
      return
    }
    const cleanNames = guestNames.map((n) => n.trim()).filter(Boolean)
    if (!cleanNames.length) {
      setError('Saisissez au moins un nom d’invité.')
      return
    }
    const targetInvitation = current.invitations.find((invitation) => invitation.id === targetInvId)
    const targetGroup = targetInvitation?.groups.find((item) => item.id === guestTargetGroupId)
    const selectedGuestRsvpMode = guestTargetGroupId
      ? targetGroup?.rsvpMode ?? 'INDIVIDUAL'
      : guestRsvpMode
    if (!guestTargetGroupId && ((selectedGuestRsvpMode === 'SINGLE' && cleanNames.length !== 1)
      || (selectedGuestRsvpMode === 'INDIVIDUAL' && cleanNames.length < 2))) {
      setError(selectedGuestRsvpMode === 'SINGLE' ? 'Indiquez une seule personne.' : 'Ajoutez au moins deux personnes au groupe.')
      return
    }
    if (selectedGuestRsvpMode === 'COUPLE' && !guestTargetGroupId && cleanNames.length !== 2) {
      setError('Pour créer une invitation de couple, saisissez exactement deux noms.')
      return
    }
    setError('')
    setGuestBusy(true)
    try {
      const r = await fetch('/api/admin/events', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addGuestsToInvitation: {
            eventId: current.id,
            invitationId: targetInvId,
            groupId: guestTargetGroupId || undefined,
            groupLabel: guestTargetGroupId ? undefined : guestGroupLabel.trim() || undefined,
            rsvpMode: guestTargetGroupId ? undefined : guestRsvpMode,
            people: cleanNames,
          },
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) {
        setError(d.error ?? 'Impossible d’ajouter les invités.')
      } else {
        setNotice(selectedGuestRsvpMode === 'COUPLE'
          ? 'Le couple a été ajouté avec un lien partagé et deux réponses individuelles.'
          : `${cleanNames.length} invité(s) ajouté(s) avec leur(s) lien(s) RSVP individuel(s).`)
        setGuestNames([''])
        setGuestGroupLabel('')
        setGuestTargetGroupId('')
        setGuestRsvpMode('SINGLE')
        setShowAddGuest(false)
        await refresh()
      }
    } catch {
      setError('Erreur réseau lors de l’ajout.')
    } finally {
      setGuestBusy(false)
    }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    setError('')
    const r = await fetch('/api/admin/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: profileName }) })
    const data = await r.json()
    if (!r.ok) setError(data.error ?? 'Impossible de modifier le nom')
    else { setSession((previous) => previous ? { user: { ...previous.user, name: data.name } } : previous); setNotice('Nom du compte mis à jour.') }
  }

  async function changeEmail(e: FormEvent) {
    e.preventDefault()
    setError('')
    const normalizedEmail = newEmail.trim().toLowerCase()
    if (normalizedEmail === session?.user.email.toLowerCase()) {
      setError('Cette adresse e-mail est déjà utilisée par votre compte.')
      return
    }
    setEmailBusy(true)
    try {
      const response = await fetch('/api/auth/change-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newEmail: normalizedEmail, currentPassword: emailCurrentPassword }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(result.message ?? result.error?.message ?? 'Impossible de modifier l’adresse e-mail.')
        return
      }

      const sessionResponse = await fetch('/api/auth/get-session')
      const refreshed = await sessionResponse.json().catch(() => null)
      if (!sessionResponse.ok || refreshed?.user?.email?.toLowerCase() !== normalizedEmail) {
        setError('L’adresse e-mail n’a pas été modifiée. Vérifiez qu’elle est disponible et que votre compte peut la modifier.')
        return
      }

      setSession({ user: { name: refreshed.user.name, email: refreshed.user.email } })
      setEmailCurrentPassword('')
      setNotice('Adresse e-mail de connexion mise à jour.')
    } catch {
      setError('Erreur réseau lors du changement d’adresse e-mail.')
    } finally {
      setEmailBusy(false)
    }
  }

  async function updateInvitation(e: FormEvent) {
    e.preventDefault()
    if (!current) return
    setError('')
    if (!program.some((stage) => stage.requiresQr)) {
      setError('Activez le contrôle QR pour au moins une cérémonie.')
      return
    }
    if (program.some((stage) => stage.mapsUrl && !googleMapsUrl(stage.mapsUrl))) {
      setError('Vérifiez les liens Google Maps du programme.')
      return
    }
    const r = await fetch('/api/admin/events', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: current.id, invitationId: currentInvitation?.id, template, settings: copySettings, program, rsvpQuestions }),
    })
    const data = await r.json()
    if (!r.ok) setError(data.error ?? 'Impossible de mettre à jour l’invitation')
    else { setNotice('Invitation mise à jour.'); await refresh(); setSection('Détail événement') }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (newPassword.length < 8) { setError('Le nouveau mot de passe doit contenir au moins 8 caractères.'); return }
    const r = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: true }) })
    const data = await r.json()
    if (!r.ok) setError(data.message ?? 'Impossible de changer le mot de passe')
    else { setCurrentPassword(''); setNewPassword(''); setNotice('Mot de passe modifié.') }
  }

  async function makeMobilePairingQr() {
    const payload = JSON.stringify({ type: 'gather-connect', version: 1, baseUrl: window.location.origin })
    setMobilePairingQr(await QRCode.toDataURL(payload, { width: 260, margin: 2 }))
  }

  function navigateSection(label: string) {
    if (label === 'Check-in') {
      location.assign('/scan')
      return
    }
    if (label === 'Invités') {
      openGuestList()
      return
    }
    if (label === 'Vue générale') setQuery('')
    setSection(label)
  }

  async function signOutOrganizer() {
    await fetch('/api/auth/sign-out', { method: 'POST' })
    setSession(null)
  }

  if (!session && pinUnlocked) {
    return (
      <main data-admin-theme={preferences.resolved} className="gather-admin-shell min-h-screen bg-[#f8f5f5] text-[#2d2426] md:flex">
        <aside className="flex w-full flex-col bg-[#4a1018] p-4 text-white md:fixed md:inset-y-0 md:w-[250px] md:p-5">
          <div className="mb-9 flex items-center gap-3 px-2 pt-1">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f1dfe2] text-[#7f1724]">
              <Heart size={20} />
            </span>
            <span>
              <b className="block text-lg tracking-tight">Gather</b>
              <small className="text-[#ead0d4]">Super Admin</small>
            </span>
          </div>

          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#dbadb3]">
            Administration
          </p>
          <div className="flex items-center gap-3 rounded-xl bg-white/12 px-3 py-3 text-sm font-semibold text-white">
            <UsersRound size={18} />
            Organisateurs & Quotas
          </div>

          <div className="mt-auto pt-6">
            <button
              type="button"
              onClick={lockAdminPin}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-[#ead9dc] transition hover:bg-white/10"
            >
              <LogOut size={14} /> Verrouiller l’admin
            </button>
          </div>
        </aside>

        <section className="min-h-screen flex-1 p-4 sm:p-7 md:ml-[250px] md:px-10 md:py-8">
          <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#7b6e71]">
                Super Admin <span className="mx-1">/</span> Comptes organisateurs
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                Gestion des organisateurs & paiements
              </h1>
            </div>
            <button type="button" onClick={lockAdminPin} className={softButton}>
              <LogOut size={15} /> Quitter l’admin
            </button>
          </header>

          <SuperAdminPanel />
        </section>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#f8f5f5] px-4 py-8 text-[#2d2426] sm:grid sm:place-items-center sm:p-8">
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#9d1a27]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-[#b68d40]/12 blur-3xl" />

        <div className="relative mx-auto grid w-full max-w-[960px] overflow-hidden rounded-[32px] border border-[#ede6e7] bg-white shadow-[0_30px_90px_-40px_#4a101855] lg:grid-cols-[1.05fr_1fr]">
          {/* Panneau éditorial gauche */}
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#4a1018] p-10 text-white lg:flex">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#b68d40]/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-12 h-64 w-64 rounded-full bg-[#9d1a27]/20 blur-2xl" />

            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#f1dfe2] text-[#4a1018] shadow-sm">
                  <Heart size={20} />
                </span>
                <div>
                  <p className="font-serif text-2xl font-semibold tracking-tight">Gather</p>
                  <p className="text-[11px] uppercase tracking-[.2em] text-[#ead0d4]">
                    Invitation Studio
                  </p>
                </div>
              </div>

              <h2 className="mt-10 font-serif text-3xl leading-snug text-[#faf7f2]">
                Créez un faire-part mémorable et suivez vos invités avec sérénité.
              </h2>
              <p className="mt-4 text-sm leading-6 text-[#ead9dc]">
                Centralisez vos invitations personnalisées, les confirmations de présence et
                l’accueil le jour J depuis un seul espace privé.
              </p>
            </div>

            <ul className="relative space-y-4 border-t border-white/10 pt-8 text-sm text-[#ead9dc]">
              <li className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-[#e7cf96]">
                  <Sparkles size={16} />
                </span>
                <span>Faire-part élégant et programme sur mesure</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-[#e7cf96]">
                  <UsersRound size={16} />
                </span>
                <span>Liens privés par invité, repas et placement de table</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-[#e7cf96]">
                  <QrCode size={16} />
                </span>
                <span>Check-in instantané par QR code à l’entrée</span>
              </li>
            </ul>
          </aside>

          {/* Panneau formulaire droite */}
          <section className="p-6 sm:p-10">
            <div className="mb-7 flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#4a1018] text-white">
                  <Heart size={18} />
                </span>
                <div>
                  <p className="font-serif text-xl font-semibold leading-none">Gather</p>
                  <p className="mt-0.5 text-[11px] text-[#7b6e71]">Invitation Studio</p>
                </div>
              </div>
            </div>

            <div className="mb-6 grid grid-cols-2 rounded-2xl bg-[#f7f1f2] p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('organizer')
                  setError('')
                }}
                className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                  loginMode === 'organizer'
                    ? 'bg-white text-[#4a1018] shadow-sm'
                    : 'text-[#7b6e71] hover:text-[#4a1018]'
                }`}
              >
                Connexion
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('pin')
                  setError('')
                }}
                className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                  loginMode === 'pin'
                    ? 'bg-white text-[#4a1018] shadow-sm'
                    : 'text-[#7b6e71] hover:text-[#4a1018]'
                }`}
              >
                Accès Admin
              </button>
            </div>

            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#2d2426]">
              {loginMode === 'pin' ? 'Espace Administrateur' : 'Content de vous revoir'}
            </h1>
            <p className="mt-1.5 text-sm text-[#7b6e71]">
              {loginMode === 'pin'
                ? 'Entrez votre code PIN à 4 chiffres pour créer des comptes et gérer les paiements.'
                : 'Connectez-vous avec les accès remis par l’administrateur.'}
            </p>

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {error}
              </p>
            )}

            {loginMode === 'pin' ? (
              <form onSubmit={submitPin} className="mt-6 space-y-5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#665258]">
                  Code PIN à 4 chiffres
                  <div className="relative mt-2">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a99da0]"
                    />
                    <input
                      required
                      type="password"
                      inputMode="numeric"
                      pattern="\d{4}"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className={`${field} pl-10 text-center text-xl font-semibold tracking-[0.6em]`}
                      placeholder="••••"
                      autoFocus
                    />
                  </div>
                </label>

                <button disabled={authBusy || pin.length !== 4} className={`${button} w-full !py-3`}>
                  {authBusy ? 'Vérification…' : 'Déverrouiller l’administration'}
                </button>
              </form>
            ) : (
              <form onSubmit={account} className="mt-6 space-y-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#665258]">
                  Adresse e-mail
                  <div className="relative mt-1.5">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a99da0]"
                    />
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`${field} pl-10`}
                      placeholder="vous@exemple.com"
                    />
                  </div>
                </label>

                <label className="block text-xs font-semibold uppercase tracking-wider text-[#665258]">
                  Mot de passe
                  <div className="relative mt-1.5">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a99da0]"
                    />
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`${field} pl-10 pr-10`}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#a99da0] transition hover:text-[#9d1a27]"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <button disabled={authBusy} className={`${button} mt-2 w-full !py-3`}>
                  {authBusy ? 'Connexion…' : 'Accéder à mon espace'}
                </button>
              </form>
            )}

            <p className="mt-7 text-center text-xs text-[#8f8386]">
              Espace privé · Les comptes organisateurs sont créés uniquement par l’administrateur.
            </p>
            <a
              href="/scan"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#e8dadd] bg-white px-4 py-3 text-sm font-semibold text-[#9d1a27] transition hover:bg-[#fbf5f6]"
            >
              <QrCode size={16} /> Accéder au scanner QR
            </a>
          </section>
        </div>
      </main>
    )
  }

  return (
    <main data-admin-theme={preferences.resolved} className="gather-admin-shell min-h-screen bg-[#f8f5f5] text-[#2d2426] md:flex">
      <AdminNavigation collapsed={sidebarCollapsed} onCollapse={toggleSidebar} position={preferences.position}
        active={section === 'Détail invité' ? 'Invités'
          : ['Détail invitation', 'Modifier invitation'].includes(section) || (section === 'Créer une invitation' && Boolean(creatingForEvent)) ? 'Invitations'
          : section === 'Détail événement' ? 'Événements' : section}
        isAdmin={Boolean(accountMeta?.isAdmin)} unread={unreadNotifications}
        events={events} eventId={current?.id ?? ''}
        onEvent={(id) => {
          setSelected(id)
          setSelectedInvitationId('')
          setSelectedPersonId('')
          setGuestFilter('all')
          setQuery('')
          setShowAddGuest(false)
        }}
        user={session.user} onLogout={() => void signOutOrganizer()} onNavigate={navigateSection}
      />

      <section
        id="dashboard-overview"
        className={`min-h-screen min-w-0 flex-1 px-4 pt-5 sm:px-7 md:px-10 md:py-8 transition-[margin] duration-200 ${preferences.position === 'bottom' ? 'pb-[calc(4rem+env(safe-area-inset-bottom))]' : 'pb-5'} ${sidebarCollapsed ? 'md:ml-[72px]' : 'md:ml-[250px]'}`}
      >
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#7b6e71]">
              Workspace <span className="mx-1">/</span> {section}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              {section === 'Vue générale'
                ? 'Bonjour, ' + session.user.name.split(' ')[0]
                : section}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <AdminThemeButton dark={preferences.resolved === 'dark'} onToggle={() => preferences.changeTheme(preferences.resolved === 'dark' ? 'light' : 'dark')}/>
            <button type="button" aria-label="Voir les notifications" onClick={() => setSection('Notifications')}
              className="relative rounded-xl border border-[#e9dfe1] bg-white p-2.5 text-[#9d1a27]">
              <Bell size={18}/>
              {unreadNotifications > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#9d1a27] px-1.5 text-[10px] font-bold text-white">{unreadNotifications}</span>}
            </button>
            {accountMeta && !accountMeta.isAdmin && (
              <span className="hidden items-center gap-2 rounded-xl border border-[#e9dfe1] bg-white px-3 py-2 text-xs text-[#72686b] sm:inline-flex">
                Quota : <b className="text-[#4a1018]">{events.length} / {accountMeta.maxEvents}</b>{' '}
                invitation(s)
              </span>
            )}
            <span className="hidden items-center gap-2 rounded-xl border border-[#e9dfe1] bg-white px-3 py-2 text-xs text-[#72686b] sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#9d1a27]" />{' '}
              {accountMeta?.isAdmin ? 'Super Admin' : 'Organisateur'}
            </span>
            {accountMeta?.isAdmin || events.length < (accountMeta?.maxEvents ?? 1) ? (
              <button
                onClick={() => {
                  setCreatingForEvent('')
                  setEventName('')
                  setSlug('')
                  setProgram(stageSeed())
                  setRsvpQuestions(defaultRsvpQuestions)
                  setGroup('')
                  setMembers([''])
                  setNumber('INV-001')
                  setTemplate(invitationTemplates[0].slug)
                  setCopySettings({ ...invitationTemplates[0].settings })
                  setWizardStep(1)
                  setSection('Créer une invitation')
                  setLinks([])
                }}
                className={button}
              >
                <Plus size={17} /> Nouvel événement
              </button>
            ) : (
              <button
                onClick={() => {
                  setSection('Invitations')
                  setLinks([])
                }}
                className={softButton}
              >
                Invitations de l’événement
              </button>
            )}
          </div>
        </header>

        {error && (
          <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-sm text-rose-800">
            {error}
          </p>
        )}
        {notice && (
          <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-sm text-rose-800">
            {notice}
          </p>
        )}

        {['Vue générale', 'Invitations', 'Invités'].includes(section) && events.length > 0 && (
          <label className="mb-5 block max-w-lg text-sm font-medium">
            Événement affiché
            <select
              value={current?.id ?? ''}
              onChange={(e) => {
                setSelected(e.target.value)
                setSelectedInvitationId('')
                setSelectedPersonId('')
                setGuestFilter('all')
                setQuery('')
                setShowAddGuest(false)
              }}
              className={`${field} mt-1.5`}
            >
              {events.map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
            </select>
          </label>
        )}

        {section === 'Notifications' ? (
          <section className="space-y-4 rounded-2xl border border-[#ede6e7] bg-white p-5">
            <BrowserNotificationSettings controls={browserNotifications}/>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-xl font-semibold">Confirmations et arrivées</h2>
                <p className="mt-1 text-sm text-[#7b6e71]">Activité de vos événements, actualisée toutes les 30 secondes.</p></div>
              <button type="button" onClick={markNotificationsRead} className={softButton}>Tout marquer comme lu</button>
            </div>
            {notifications.length === 0 && <p className="py-8 text-center text-sm text-[#7b6e71]">Aucune activité enregistrée.</p>}
            {notifications.map((item) => (
              <button key={item.id} type="button" onClick={() => {
                setSelected(item.eventId)
                setSelectedPersonId(item.personId)
                setSection('Détail invité')
              }} className="flex w-full items-start gap-3 rounded-xl border border-[#ede6e7] p-4 text-left hover:bg-[#faf4f5]">
                <span className="rounded-full bg-[#f5e8ea] p-2 text-[#9d1a27]"><Bell size={16}/></span>
                <span className="min-w-0 flex-1"><b>{item.name}</b>
                  <span className="block text-sm text-[#665258]">{item.title} · {item.eventName}</span>
                  <time className="mt-1 block text-xs text-[#8f8386]" dateTime={item.date}>{new Date(item.date).toLocaleString('fr-FR')}</time>
                </span>
                {Date.parse(item.date) > notificationReadAt && <span className="mt-2 h-2 w-2 rounded-full bg-[#9d1a27]" aria-label="Non lu"/>}
              </button>
            ))}
          </section>
        ) : section === 'Aperçu du template' ? (
          <section className="space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => setSection(templatePreviewReturnSection)}
                  className="text-xs font-semibold text-[#9d1a27]"
                >
                  ← Retour au formulaire
                </button>
                <h2 className="mt-2 text-2xl font-semibold">
                  {previewTemplate.name}
                </h2>
                <p className="mt-1 text-sm text-[#7b6e71]">
                  Aperçu avec le nom « {(templatePreviewReturnSection === 'Modifier invitation'
                    ? currentInvitation?.groups.flatMap((item) => item.people)[0]?.name
                    : members.find((member) => member.trim())?.trim()) || 'Nom de l’invité'} ».
                </p>
              </div>
              <button
                type="button"
                onClick={() => { selectTemplate(previewTemplate); setSection(templatePreviewReturnSection) }}
                className={button}
              >
                <Check size={15} /> Utiliser ce template
              </button>
            </header>
            <div className="overflow-hidden rounded-2xl border border-[#ede6e7] bg-white p-3 sm:p-6">
              <InvitationTemplateRenderer
                template={previewTemplate.slug}
                settings={previewTemplateSettings}
                program={program}
                guestName={(templatePreviewReturnSection === 'Modifier invitation'
                  ? currentInvitation?.groups.flatMap((item) => item.people)[0]?.name
                  : members.find((member) => member.trim())?.trim()) || 'Nom de l’invité'}
                invitationNumber={number}
                invitationLabel={group || undefined}
                interactiveEnvelope
                rsvpSlot={<InvitationRsvpPreview questions={rsvpQuestions} />}
              />
            </div>
          </section>
        ) : section === 'Organisateurs' && accountMeta?.isAdmin ? (
          <SuperAdminPanel />
        ) : section === 'Créer une invitation' ? (
          <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
            <form ref={createFormRef} onSubmit={create} className="space-y-6">
              <div className="rounded-2xl border border-[#ede6e7] bg-white p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between text-xs text-[#7b6e71]">
                  <span>Étape {wizardStep} sur {wizardStepCount}</span>
                  <span>{Math.round((wizardStep / wizardStepCount) * 100)} %</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#f0e7e8]">
                  <div className="h-full rounded-full bg-[#9d1a27] transition-all" style={{ width: `${(wizardStep / wizardStepCount) * 100}%` }} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(creatingForEvent ? ['Invitation', 'Contenu', 'Invités'] : ['Événement', 'Template', 'Programme', 'Invités', 'RSVP']).map((label, index) => (
                    <button key={label} type="button" disabled={index + 1 > wizardStep} onClick={() => setWizardStep(index + 1)} className={`rounded-full px-3 py-1 text-xs ${wizardStep === index + 1 ? 'bg-[#9d1a27] text-white' : index + 1 < wizardStep ? 'bg-[#f5e8ea] text-[#9d1a27]' : 'bg-[#f8f5f5] text-[#a99da0]'}`}>
                      {index + 1}. {label}
                    </button>
                  ))}
                </div>
              </div>
              {/* 1. Identité de l’événement */}
              {wizardStep === 1 && (
              <section data-create-step="1" className="rounded-2xl border border-[#ede6e7] bg-white p-6 shadow-xs">
                <div className="mb-5">
                  <span className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#9d1a27]">
                    {creatingForEvent ? 'Étape 1 sur 3' : 'Étape 1 sur 5'}
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-[#34272a]">
                    {creatingForEvent ? 'Nom de cette invitation' : 'Identité de l’événement'}
                  </h2>
                  <p className="mt-1 text-sm text-[#7b6e71]">
                    {creatingForEvent ? 'Cette invitation spéciale sera rattachée à l’événement sélectionné.' : 'Le nom sert à créer automatiquement l’adresse de votre événement.'}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {!creatingForEvent && <label className="text-sm font-medium text-[#5e4348]">Type d’événement<select value={eventType} onChange={(e) => setEventType(e.target.value)} className={`${field} mt-1.5`}><option value="wedding">Mariage</option></select></label>}
                  {creatingForEvent ? <>
                    <label className="text-sm font-medium text-[#5e4348] sm:col-span-2">Nom de cette invitation<input required value={invitationName} onChange={(e) => setInvitationName(e.target.value)} className={`${field} mt-1.5`} placeholder="Ex. Invitation famille Mike" /></label>
                  </> : <>
                    <label className="text-sm font-medium text-[#5e4348] sm:col-span-2">Nom de l’événement<input required value={eventName} onChange={(e) => { setEventName(e.target.value); setSlug(slugifyEventName(e.target.value)) }} className={`${field} mt-1.5`} placeholder="Mariage de Mike" /></label>
                    <label className="text-sm font-medium text-[#5e4348] sm:col-span-2">Adresse de l’événement<input required readOnly value={slug} className={`${field} mt-1.5 bg-[#f7eef0] text-[#8f8386]`} placeholder="Le slug sera créé à partir du nom" /><span className="mt-1 block text-xs font-normal text-[#8f8386]">gather.app/e/{slug || 'nom-de-votre-evenement'}</span></label>
                  </>}
                </div>
              </section>

              )}
              {/* 2. Template, textes et aperçu en direct */}
              {wizardStep === 2 && (
              <section data-create-step="2" className="rounded-2xl border border-[#ede6e7] bg-white p-5 shadow-xs sm:p-6">
                <div className="mb-5">
                  <span className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#9d1a27]">
                    {creatingForEvent ? 'Étape 2 sur 3' : 'Étape 2 sur 5'}
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-[#34272a]">
                    Template et personnalisation
                  </h2>
                  <p className="mt-1 text-sm text-[#7b6e71]">
                    Le choix du modèle et chaque modification sont visibles immédiatement dans l’aperçu.
                  </p>
                </div>

                <InvitationTemplatePicker
                  selectedSlug={template}
                  settings={copySettings}
                  program={program}
                  guestName={members.find((member) => member.trim())?.trim() || 'Nom de l’invité'}
                  onSelect={selectTemplate}
                  onOpenPreview={openTemplatePreview}
                />

                <div className="grid items-start gap-6 xl:grid-cols-[minmax(290px,.8fr)_minmax(0,1.2fr)]">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                    {template === 'sifa-rony-photo' && <div className="sm:col-span-2 xl:col-span-1">
                      <TemplatePhotoSettings key={template} settings={copySettings}
                        onChange={(key, value) => setCopySettings((current) => ({ ...current, [key]: value }))}/>
                    </div>}
                    {Object.entries(copySettings).filter(([key]) => visibleTemplateSetting(key)).map(([key, value]) => (
                      <label key={key} className={`text-sm font-medium text-[#5e4348] ${key === 'welcomeText' || key === 'coverImageUrl' ? 'sm:col-span-2 xl:col-span-1' : ''}`}>
                        {settingLabels[key] ?? key}
                        {renderSettingInput(key, value, (nextValue) => changeTemplateSetting(key, nextValue))}
                      </label>
                    ))}
                  </div>
                  <aside className="xl:sticky xl:top-5">
                    <div className="mb-2 flex items-center justify-between gap-3"><div><p className="text-xs font-semibold text-[#9d1a27]">APERÇU EN DIRECT</p><p className="text-[11px] text-[#8f8386]">{invitationTemplates.find((item) => item.slug === template)?.name ?? template}</p></div><span className="rounded-full bg-[#f5e8ea] px-2.5 py-1 text-[10px] font-semibold text-[#9d1a27]">{creatingForEvent ? 'Invitation spéciale' : 'Première invitation'}</span></div>
                    <div className="max-h-[70vh] overflow-y-auto rounded-2xl bg-[#f4f5f0] p-3 sm:p-4">
                      <InvitationTemplateRenderer template={template} settings={copySettings} program={program} guestName={members.find((member) => member.trim())?.trim() || undefined} />
                    </div>
                  </aside>
                </div>
              </section>

              )}
              {/* 3. Programme */}
              {!creatingForEvent && wizardStep === 3 && (
              <section data-create-step="3" className="rounded-2xl border border-[#ede6e7] bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#9d1a27]">
                      Étape 3 sur 5
                    </span>
                    <h2 className="mt-1 text-lg font-semibold text-[#34272a]">
                      Programme de la journée
                    </h2>
                    <p className="mt-1 text-sm text-[#7b6e71]">
                      Ajoutez ou ajustez les différentes étapes (commune, église, réception…).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setProgram([
                        ...program,
                        {
                          id: crypto.randomUUID(),
                          kind: 'custom',
                          title: 'Nouvelle étape',
                          description: '',
                          date: '',
                          startTime: '',
                          endTime: '',
                          venue: '',
                          address: '',
                          dressCode: '',
                          decor: '',
                        },
                      ])
                    }
                    className={softButton}
                  >
                    <Plus size={15} /> Ajouter une étape
                  </button>
                </div>

                <div className="mt-5 space-y-4">
                  {program.map((stage, index) => (
                    <div
                      key={stage.id}
                      className="rounded-2xl border border-[#f0e7e8] bg-[#fcf9f9] p-5"
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <span className="rounded-full bg-[#f5e8ea] px-3 py-1 text-xs font-semibold text-[#9d1a27]">
                          Étape {index + 1}
                        </span>
                        <button
                          type="button"
                          disabled={program.length === 1}
                          onClick={() => removeProgramStage(stage.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[#7b6e71] transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-35"
                        >
                          <Trash2 size={13} /> Retirer
                        </button>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <label className="text-xs font-medium text-[#665258]">
                          Type
                          <select
                            value={stage.kind}
                            onChange={(e) =>
                              setProgram(
                                program.map((x) =>
                                  x.id === stage.id ? { ...x, kind: e.target.value } : x,
                                ),
                              )
                            }
                            className={`${field} mt-1`}
                          >
                            <option value="civil">Mariage civil / commune</option>
                            <option value="religious">Cérémonie religieuse</option>
                            <option value="reception">Fête / réception</option>
                            <option value="custom">Autre moment</option>
                          </select>
                        </label>

                        <label className="text-xs font-medium text-[#665258]">
                          Nom de l’étape
                          <input
                            value={stage.title}
                            onChange={(e) =>
                              setProgram(
                                program.map((x) =>
                                  x.id === stage.id ? { ...x, title: e.target.value } : x,
                                ),
                              )
                            }
                            className={`${field} mt-1`}
                            placeholder="Ex. Cocktail de bienvenue"
                          />
                        </label>

                        <label className="text-xs font-medium text-[#665258]">
                          Date
                          <input
                            type="date"
                            value={stage.date}
                            onChange={(e) => changeProgramStage(stage.id, 'date', e.target.value)}
                            className={`${field} mt-1`}
                          />
                        </label>
                        <button type="button" disabled={!validEventDate(stage.date)}
                          onClick={() => setCopySettings((settings) => ({ ...settings, eventDateIso: stage.date, eventDate: formatEventDay(stage.date) }))}
                          className="text-left text-xs font-semibold text-[#9d1a27] disabled:opacity-40">
                          Utiliser cette date sur le faire-part
                        </button>

                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="text-xs font-medium text-[#665258]">
                            Début
                            <input
                              type="time"
                              value={stage.startTime}
                              onChange={(e) =>
                                setProgram(
                                  program.map((x) =>
                                    x.id === stage.id ? { ...x, startTime: e.target.value } : x,
                                  ),
                                )
                              }
                              className={`${field} mt-1`}
                            />
                          </label>
                          <label className="text-xs font-medium text-[#665258]">
                            Fin
                            <input
                              type="time"
                              value={stage.endTime}
                              onChange={(e) =>
                                setProgram(
                                  program.map((x) =>
                                    x.id === stage.id ? { ...x, endTime: e.target.value } : x,
                                  ),
                                )
                              }
                              className={`${field} mt-1`}
                            />
                          </label>
                        </div>

                        <label className="text-xs font-medium text-[#665258]">
                          Lieu
                          <input
                            value={stage.venue}
                            onChange={(e) =>
                              setProgram(
                                program.map((x) =>
                                  x.id === stage.id ? { ...x, venue: e.target.value, mapsUrl: '' } : x,
                                ),
                              )
                            }
                            className={`${field} mt-1`}
                            placeholder="Commune, église, salle…"
                          />
                        </label>

                        <label className="text-xs font-medium text-[#665258]">
                          Adresse
                          <input
                            value={stage.address}
                            onChange={(e) =>
                              setProgram(
                                program.map((x) =>
                                  x.id === stage.id ? { ...x, address: e.target.value, mapsUrl: '' } : x,
                                ),
                              )
                            }
                            className={`${field} mt-1`}
                            placeholder="Adresse complète"
                          />
                        </label>

                        <StageMapsField value={stage.mapsUrl} venue={stage.venue} address={stage.address} city={copySettings.city}
                          onChange={(mapsUrl) => setProgram((stages) => stages.map((item) => item.id === stage.id ? { ...item, mapsUrl } : item))} />
                        {renderStageAccess(stage)}
                        <PhotoSlot title="Photo du thème (facultative)" value={stage.themeImage || ''}
                          onChange={(value) => changeProgramStage(stage.id, 'themeImage', value)}
                          onRemove={stage.themeImage ? () => changeProgramStage(stage.id, 'themeImage', '') : undefined} />

                        <label className="text-xs font-medium text-[#665258]">
                          Code vestimentaire
                          <input
                            value={stage.dressCode}
                            onChange={(e) =>
                              setProgram(
                                program.map((x) =>
                                  x.id === stage.id ? { ...x, dressCode: e.target.value } : x,
                                ),
                              )
                            }
                            className={`${field} mt-1`}
                            placeholder="Ex. tenue de ville, wax…"
                          />
                        </label>

                        <label className="text-xs font-medium text-[#665258]">
                          Décor / indication
                          <input
                            value={stage.decor}
                            onChange={(e) =>
                              setProgram(
                                program.map((x) =>
                                  x.id === stage.id ? { ...x, decor: e.target.value } : x,
                                ),
                              )
                            }
                            className={`${field} mt-1`}
                            placeholder="Thème ou détail utile"
                          />
                        </label>

                        <label className="text-xs font-medium text-[#665258] sm:col-span-2">
                          Informations complémentaires
                          <textarea
                            value={stage.description}
                            onChange={(e) =>
                              setProgram(
                                program.map((x) =>
                                  x.id === stage.id ? { ...x, description: e.target.value } : x,
                                ),
                              )
                            }
                            className={`${field} mt-1`}
                            rows={2}
                            placeholder="Déroulement, accueil, consignes…"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              )}
              {/* 5. Questions RSVP flexibles */}
              {!creatingForEvent && wizardStep === 5 && (
              <section data-create-step="5" className="rounded-2xl border border-[#ede6e7] bg-white p-6 shadow-xs">
                <div className="mb-4">
                  <span className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#9d1a27]">
                    Étape 5 sur 5
                  </span>
                </div>
                <RsvpQuestionBuilder questions={rsvpQuestions} onChange={setRsvpQuestions} />
              </section>

              )}
              {/* 4. Groupe & invités */}
              {wizardStep === (creatingForEvent ? 3 : 4) && (
              <section data-create-step={creatingForEvent ? 3 : 4} className="rounded-2xl border border-[#ede6e7] bg-white p-6 shadow-xs">
                <div className="mb-5">
                  <span className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#9d1a27]">
                    {creatingForEvent ? 'Étape 3 sur 3' : 'Étape 4 sur 5'}
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-[#34272a]">
                    Personnes de cette invitation
                  </h2>
                  <p className="mt-1 text-sm text-[#7b6e71]">
                    Choisissez une personne seule, un couple ou un groupe d’amis.
                  </p>
                </div>

                <InvitationTypePicker value={rsvpMode} name="creation-type" onChange={setRsvpMode} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-[#5e4348]">
                    Type ou nom des convives
                    <input
                      required
                      value={group}
                      onChange={(e) => setGroup(e.target.value)}
                      className={`${field} mt-1.5`}
                      placeholder="Personne seule, couple, famille ou amis"
                    />
                  </label>

                  <label className="text-sm font-medium text-[#5e4348]">
                    Référence d’invitation
                    <input
                      required
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      className={`${field} mt-1.5`}
                    />
                  </label>
                </div>

                <div className="mt-5 rounded-2xl border border-[#f0e7e8] bg-[#fcf9f9] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#34272a]">Personnes invitées</h3>
                    <button
                      type="button"
                      disabled={rsvpMode === 'SINGLE' || (rsvpMode === 'COUPLE' && members.length >= 2)}
                      onClick={() => setMembers([...members, ''])}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#e8dadd] bg-white px-3 py-1.5 text-xs font-semibold text-[#9d1a27] hover:bg-[#fbf5f6] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus size={14} /> Ajouter une personne
                    </button>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {members.map((person, index) => (
                      <div key={index} className="rounded-xl border border-[#ede6e7] bg-white p-3">
                       <div className="flex items-center gap-2">
                        <span className="grid h-10 w-9 shrink-0 place-items-center rounded-xl bg-white text-xs font-semibold text-[#7b6e71] ring-1 ring-[#ede6e7]">
                          {index + 1}
                        </span>
                        <input
                          required
                          value={person}
                          onChange={(e) =>
                            setMembers(members.map((x, i) => (i === index ? e.target.value : x)))
                          }
                          className={field}
                          placeholder={`Nom complet de l’invité ${index + 1}`}
                        />
                        <button
                          type="button"
                          disabled={members.length === 1}
                          onClick={() => {
                            setMembers(members.filter((_, i) => i !== index))
                          }}
                          className="rounded-lg p-2 text-[#8f8386] transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"
                          aria-label={`Retirer la personne ${index + 1}`}
                        >
                          <Trash2 size={15} />
                        </button>
                       </div>
                      </div>
                    ))}
                  </div>
                </div>
                {rsvpMode === 'COUPLE' && members.length !== 2 && (
                  <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Un couple doit avoir exactement deux personnes. Ajoutez le deuxième nom ou retirez les personnes en trop.
                  </p>
                )}
                {creatingForEvent && (
                  <p className="mt-4 rounded-xl border border-[#eadfe1] bg-[#faf4f5] p-4 text-sm leading-6 text-[#665258]">
                    {rsvpMode === 'COUPLE'
                      ? 'Le couple partagera un seul lien. Chacune des deux personnes remplira son formulaire RSVP et recevra son billet personnel.'
                      : 'Chaque ami aura son propre lien, son formulaire RSVP et son billet personnel.'}
                  </p>
                )}
              </section>

              )}
              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ede6e7] bg-white p-4">
                <div className="flex gap-2">
                  <button type="button" disabled={wizardStep <= 1} onClick={() => { setWizardStep((step) => Math.max(1, step - 1)); setError('') }} className={softButton}>← Précédent</button>
                  <button type="button" onClick={() => setPreview(true)} className={softButton}><Eye size={16} /> Aperçu</button>
                </div>
                {wizardStep < wizardStepCount ? (
                  <button type="button" onClick={continueCreation} className={button}>Continuer →</button>
                ) : links.length > 0 ? (
                  <button type="button" onClick={() => setSection('Détail événement')} className={button}>Terminer et ouvrir l’événement</button>
                ) : (
                  <button type="submit" disabled={createBusy} className={button}><Plus size={16} /> {createBusy ? 'Création en cours…' : 'Créer et générer les liens'}</button>
                )}
              </div>

              {links.length > 0 && (
                <div className="rounded-2xl border border-[#f1dfe2] bg-[#f7eef0] p-5">
                  <b className="text-sm text-[#4a1018]">Lien(s) RSVP généré(s)</b>
                  <div className="mt-3 space-y-2.5">
                    {links.map((l) => (
                      <div
                        key={l.url}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm shadow-xs"
                      >
                        <span className="font-medium">{l.name}</span>
                        <div className="flex items-center gap-2">
                          <a
                            className="max-w-[240px] truncate text-[#9d1a27] underline"
                            href={l.url}
                          >
                            {l.url}
                          </a>
                          <button
                            type="button"
                            title="Copier le lien"
                            onClick={() => {
                              navigator.clipboard.writeText(l.url)
                              setCopiedUrl(l.url)
                              setTimeout(() => setCopiedUrl(''), 2000)
                            }}
                            className="rounded-lg p-1.5 text-[#75696c] hover:bg-[#f7eef0]"
                          >
                            {copiedUrl === l.url ? <Check size={15} /> : <Copy size={15} />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>

            <aside className="h-fit space-y-4 rounded-2xl border border-[#ede6e7] bg-white p-5">
              <h3 className="font-semibold text-[#34272a]">À propos des liens</h3>
              <p className="text-sm leading-6 text-[#7b6e71]">
                {rsvpMode === 'COUPLE'
                  ? 'Le couple partage un lien sécurisé pour ouvrir les deux formulaires RSVP individuels. Chaque personne obtient son propre billet après confirmation.'
                  : 'Un lien sécurisé est généré pour chaque personne. Il permet de répondre au RSVP et donne accès à son billet personnel après confirmation.'}
              </p>
              <div className="flex items-center gap-2 rounded-xl bg-[#faf4f5] p-3 text-xs text-[#6b5b5f]">
                <Check size={16} className="shrink-0 text-[#9d1a27]" />
                Le numéro d’invitation identifie le groupe.
              </div>
            </aside>
          </div>
        ) : section === 'Événements' ? (
          <section className="space-y-5">
            <div className="flex items-end justify-between"><div><h2 className="text-xl font-semibold">Mes événements</h2><p className="mt-1 text-sm text-[#7b6e71]">Chaque événement possède son programme, son RSVP et ses statistiques.</p></div><span className="rounded-xl bg-white px-3 py-2 text-sm text-[#7b6e71]">{events.length} / {accountMeta?.isAdmin ? '∞' : accountMeta?.maxEvents ?? 1}</span></div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{events.map((ev) => <article key={ev.id} className="rounded-2xl border border-[#ede6e7] bg-white p-5 shadow-xs"><button onClick={() => { setSelected(ev.id); setSection('Détail événement') }} className="w-full text-left hover:opacity-80"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f5e8ea] text-[#9d1a27]"><CalendarDays size={20}/></span><h3 className="mt-4 text-lg font-semibold">{ev.name}</h3><p className="mt-1 text-xs text-[#8f8386]">{ev.slug} · {ev.program.length} étape(s) · {ev.invitations.length} invitation(s)</p><div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-center"><span><b className="block">{ev.groups.flatMap(g=>g.people).length}</b><small>Invités</small></span><span><b className="block">{ev.groups.flatMap(g=>g.people).filter(p=>p.response?.status==='accepted').length}</b><small>Confirmés</small></span><span><b className="block">{ev.groups.flatMap(g=>g.people).filter(p=>p.checkIn).length}</b><small>Arrivés</small></span></div></button><button type="button" disabled={deleteBusyId === `event:${ev.id}`} onClick={() => deleteRecord('event', ev.id, ev.name)} className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14}/>{deleteBusyId === `event:${ev.id}` ? 'Suppression…' : 'Supprimer l’événement'}</button></article>)}
            {events.length === 0 && <div className="rounded-2xl border border-dashed bg-white p-10 text-center"><h3 className="font-semibold">Aucun événement</h3><button onClick={() => { setCreatingForEvent(''); setWizardStep(1); setEventName(''); setSlug(''); setLinks([]); setRsvpMode('SINGLE'); setMembers(['']); setSection('Créer une invitation') }} className={`${button} mt-4`}><Plus size={16}/> Créer un événement</button></div>}</div>
          </section>
        ) : section === 'Invitations' ? (
          <section className="space-y-5"><div className="flex items-center justify-between"><div><h2 className="text-xl font-semibold">Invitations · {current?.name ?? 'Sélectionnez un événement'}</h2><p className="mt-1 text-sm text-[#7b6e71]">Chaque invitation possède son template et sa liste de personnes.</p></div>{current && <button onClick={() => { setCreatingForEvent(current.id); setWizardStep(1); setLinks([]); setInvitationName(''); setGroup(''); setMembers(['']); setRsvpMode('SINGLE'); setNumber(`INV-${String(current.invitations.length + 1).padStart(3, '0')}`); setTemplate(invitationTemplates[0].slug); setCopySettings({ ...invitationTemplates[0].settings }); setSection('Créer une invitation') }} className={button}><Plus size={15}/> Nouvelle invitation</button>}</div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(current?.invitations ?? []).map((invite) => renderInvitationCard(invite, true))}
            </div>
            {(current?.invitations.length ?? 0) === 0 && <p className="rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-[#7b6e71]">Aucune invitation pour cet événement.</p>}
          </section>
        ) : section === 'Détail événement' && current ? (
          <>
          <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ede6e7] bg-white p-4">
            <div><p className="text-sm font-semibold">État de l’événement</p><p className="mt-1 text-xs text-[#7b6e71]">{current.isActive ? 'Les invités peuvent ouvrir leur faire-part et répondre.' : 'Les invitations sont temporairement indisponibles.'}</p></div>
            <button type="button" onClick={() => void setEventActive(current.id, !current.isActive)} className={current.isActive ? 'rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700' : button}>{current.isActive ? 'Désactiver l’événement' : 'Réactiver l’événement'}</button>
          </section>
          <section className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><button onClick={()=>setSection('Événements')} className="text-xs font-semibold text-[#8c2935]">← Tous les événements</button><h2 className="mt-2 text-2xl font-semibold">{current.name}</h2><p className="mt-1 text-sm text-[#7b6e71]">{current.slug} · {current.program.length} étapes · {current.invitations.length} invitations</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>{setSection('Modifier invitation');setPreview(false)}} className={softButton}><Settings size={15}/> Configurer événement et invitation</button><a href="/scan" className={button}><ScanLine size={15}/> Check-in</a><button type="button" disabled={deleteBusyId === `event:${current.id}`} onClick={() => deleteRecord('event', current.id, current.name)} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14}/>{deleteBusyId === `event:${current.id}` ? 'Suppression…' : 'Supprimer'}</button></div></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[['Personnes invitées',people.length],['Présences confirmées',yes.length],['Déclins',people.filter(p=>p.response?.status==='declined').length],['Déjà arrivées',arrived.length]].map(([label,value]:any)=><div key={label} className="rounded-2xl border border-[#ede6e7] bg-white p-4"><small className="text-[#7b6e71]">{label}</small><b className="mt-1 block text-2xl">{value}</b></div>)}</div><section className="rounded-2xl border border-[#ede6e7] bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Invitations de cet événement</h3><p className="mt-1 text-xs text-[#7b6e71]">Chaque carte garde son modèle et ses invités. RSVP et statistiques restent partagés par l’événement.</p></div><button onClick={()=>{setCreatingForEvent(current.id);setWizardStep(1);setLinks([]);setGroup('');setMembers(['']);setRsvpMode('SINGLE');setInvitationName('');setNumber(`INV-${String(current.invitations.length+1).padStart(3,'0')}`);setTemplate(invitationTemplates[0].slug);setCopySettings({...invitationTemplates[0].settings});setSection('Créer une invitation')}} className={button}><Plus size={14}/> Ajouter une invitation</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{current.invitations.map((invite)=>{const ps=invite.groups.flatMap(g=>g.people);return <article key={invite.id} className="flex flex-col items-start gap-3 rounded-xl border border-[#ede6e7] p-4"><button type="button" onClick={()=>{setSelectedInvitationId(invite.id);setSection('Détail invitation')}} className="text-left hover:opacity-80"><b className="text-sm">{invite.name}</b><p className="mt-1 text-xs text-[#7b6e71]">{invitationTemplates.find(t=>t.slug===invite.template)?.name??invite.template} · {ps.length} personne(s)</p></button><button type="button" disabled={deleteBusyId === `invitation:${invite.id}`} onClick={() => deleteRecord('invitation', invite.id, invite.name)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14}/>{deleteBusyId === `invitation:${invite.id}` ? 'Suppression…' : 'Supprimer'}</button></article>})}</div></section><section className="rounded-2xl border border-[#ede6e7] bg-white p-5"><h3 className="font-semibold">Vue des réponses</h3><p className="mt-1 text-xs text-[#7b6e71]">Progression des réponses pour cet événement ({people.length} personnes).</p><div className="mt-4 space-y-3">{[{label:'Confirmés',count:yes.length,color:'bg-rose-700'},{label:'En attente',count:people.filter(p=>!p.response).length,color:'bg-amber-500'},{label:'Déclinés',count:people.filter(p=>p.response?.status==='declined').length,color:'bg-rose-500'},{label:'Arrivés',count:arrived.length,color:'bg-sky-600'}].map(row=><div key={row.label}><div className="mb-1 flex justify-between text-xs"><span>{row.label}</span><b>{row.count} · {people.length?Math.round(row.count/people.length*100):0}%</b></div><div className="h-2 overflow-hidden rounded-full bg-[#f0e7e8]"><div className={`h-full rounded-full ${row.color}`} style={{width:`${people.length?Math.min(100,row.count/people.length*100):0}%`}}/></div></div>)}</div></section><RsvpStatsPanel questions={current.rsvpQuestions ?? []} confirmedPeople={yes} onEditQuestions={()=>{setSection('Modifier invitation');setPreview(false)}}/><div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]"><section className="rounded-2xl border border-[#ede6e7] bg-white p-5"><h3 className="font-semibold">Programme</h3><div className="mt-3 space-y-3">{current.program.map((stage,index)=><div key={stage.id} className="rounded-xl bg-[#faf6f6] p-3"><b className="text-sm">{index+1}. {stage.title}</b><p className="mt-1 text-xs text-[#7b6e71]">{stage.date} · {stage.startTime}{stage.endTime?`–${stage.endTime}`:''} · {stage.venue}</p></div>)}</div></section><section className="rounded-2xl border border-[#ede6e7] bg-white p-5"><div className="flex items-center justify-between"><div><h3 className="font-semibold">Liste des personnes invitées</h3><p className="mt-1 text-xs text-[#8f8386]">Réponses, préférences, table et arrivée.</p></div><button onClick={()=>navigateSection('Invités')} className={softButton}>Ouvrir la liste complète</button></div><div className="mt-4 space-y-2">{people.slice(0,8).map(person=><div key={person.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#faf6f6] px-3 py-2.5"><div><b className="text-sm">{person.name}</b><p className="text-xs text-[#7b6e71]">{person.group.label} · {person.group.number}</p></div><span className="text-xs text-[#7b6e71]">{person.checkIn?'Arrivé':person.response?.status==='accepted'?'Confirmé':person.response?.status==='declined'?'A décliné':'En attente'}</span></div>)}</div>{people.length>8&&<button onClick={()=>navigateSection('Invités')} className="mt-3 text-xs font-semibold text-[#9d1a27]">Voir les {people.length} personnes</button>}</section></div></section>
          </>
        ) : section === 'Détail invitation' && current && currentInvitation ? (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <button onClick={() => setSection('Détail événement')} className="text-xs font-semibold text-[#8c2935]">← Événement {current.name}</button>
                <h2 className="mt-2 text-2xl font-semibold">{currentInvitation.name}</h2>
                <p className="mt-1 text-sm text-[#7b6e71]">Modèle : {invitationTemplates.find((t) => t.slug === currentInvitation.template)?.name ?? currentInvitation.template}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => { setTemplate(currentInvitation.template); setCopySettings(syncProgramSettings(currentInvitation.settings, current.program)); setSection('Modifier invitation') }} className={button}><Settings size={15} /> Modifier cette invitation</button>
                <button type="button" disabled={deleteBusyId === `invitation:${currentInvitation.id}`} onClick={() => deleteRecord('invitation', currentInvitation.id, currentInvitation.name)} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14}/>{deleteBusyId === `invitation:${currentInvitation.id}` ? 'Suppression…' : 'Supprimer'}</button>
              </div>
            </div>
            <div className="rounded-2xl border border-[#ede6e7] bg-white p-4">
              <InvitationTemplateRenderer
                template={currentInvitation.template}
                settings={currentInvitation.settings}
                program={current.program}
                guestName={currentInvitation.groups.flatMap((item) => item.people)[0]?.name}
              />
            </div>
            <section className="rounded-2xl border border-[#ede6e7] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">Personnes attachées à cette invitation</h3>
                  <p className="mt-1 text-xs text-[#7b6e71]">Les couples partagent un lien, mais répondent chacun avec leur propre formulaire et billet. Les amis gardent un lien par personne.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGuestTargetInvitationId(currentInvitation.id)
                    setGuestTargetGroupId('')
                    setGuestGroupLabel('')
                    setGuestNames([''])
                    setGuestRsvpMode('SINGLE')
                    setShowAddGuest((v) => !v)
                  }}
                  className={button}
                >
                  <UserPlus size={15} /> Ajouter un invité
                </button>
              </div>

              {showAddGuest && (
                <form onSubmit={(e) => addGuestsToExistingInvitation(e, currentInvitation.id)} className="mt-4 rounded-2xl border border-[#e8dadd] bg-[#fcf7f8] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <b className="text-sm text-[#34272a]">Nouvel invité lié à « {currentInvitation.name} »</b>
                    <button type="button" onClick={() => setShowAddGuest(false)} className="text-xs text-[#7b6e71] hover:text-[#34272a]">Fermer</button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-[#5e4348]">
                      Groupe existant (optionnel)
                      <select
                        value={guestTargetGroupId}
                        onChange={(e) => {
                          const nextGroupId = e.target.value
                          setGuestTargetGroupId(nextGroupId)
                          const nextGroup = currentInvitation.groups.find((item) => item.id === nextGroupId)
                          setGuestRsvpMode(nextGroup?.rsvpMode ?? 'INDIVIDUAL')
                        }}
                        className={`${field} mt-1`}
                      >
                        <option value="">Créer un nouveau groupe</option>
                        {currentInvitation.groups.map((g) => (
                          <option key={g.id} value={g.id} disabled={g.rsvpMode === 'SINGLE' || (g.rsvpMode === 'COUPLE' && g.people.length >= 2)}>{g.label} ({g.number}) · {g.rsvpMode === 'COUPLE' ? 'couple' : g.rsvpMode === 'SINGLE' ? 'célibataire' : 'amis'}</option>
                        ))}
                      </select>
                    </label>
                    {!guestTargetGroupId && (
                      <label className="text-xs font-medium text-[#5e4348]">
                        Nom du groupe / famille (optionnel)
                        <input
                          value={guestGroupLabel}
                          onChange={(e) => setGuestGroupLabel(e.target.value)}
                          placeholder="Ex. Couple Martin, Ami…"
                          className={`${field} mt-1`}
                        />
                      </label>
                    )}
                  </div>
                  {guestTargetGroupId ? (
                    <p className="rounded-lg bg-white p-3 text-xs text-[#7b6e71]">
                      Mode de ce groupe : {guestRsvpMode === 'COUPLE' ? 'couple, lien partagé et réponses individuelles' : guestRsvpMode === 'SINGLE' ? 'célibataire, lien individuel' : 'amis, un lien par personne'}.
                    </p>
                  ) : (
                    <InvitationTypePicker name="guest-rsvp-mode-detail" value={guestRsvpMode} onChange={setGuestRsvpMode} />
                  )}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#5e4348]">Nom(s) de(s) l’invité(s)</span>
                      <button type="button" disabled={guestRsvpMode === 'SINGLE' || (guestRsvpMode === 'COUPLE' && guestNames.length + (guestTargetGroupId ? currentInvitation.groups.find((item) => item.id === guestTargetGroupId)?.people.length ?? 0 : 0) >= 2)} onClick={() => setGuestNames([...guestNames, ''])} className="inline-flex items-center gap-1 text-xs font-semibold text-[#9d1a27] hover:underline disabled:opacity-40">
                        <Plus size={13} /> Autre personne
                      </button>
                    </div>
                    {guestNames.map((name, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          required
                          value={name}
                          onChange={(e) => setGuestNames(guestNames.map((x, i) => (i === idx ? e.target.value : x)))}
                          placeholder={`Nom complet de l’invité ${idx + 1}`}
                          className={field}
                        />
                        {guestNames.length > 1 && (
                          <button type="button" onClick={() => removeGuestName(idx)} className="rounded-lg p-2 text-[#8f8386] hover:bg-rose-50 hover:text-rose-700" aria-label="Retirer">
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button type="button" onClick={() => setShowAddGuest(false)} className={softButton}>Annuler</button>
                    <button type="submit" disabled={guestBusy} className={button}>{guestBusy ? 'Ajout…' : 'Enregistrer et générer le lien'}</button>
                  </div>
                </form>
              )}

              <div className="mt-4 space-y-2.5">
                {currentInvitation.groups.flatMap((g) => g.people.map((p) => ({ ...p, group: g }))).map((p) => {
                  const inviteToken = getGroupInviteToken(p, p.group)
                  const groupLinkOwner = p.group.people.find((person) => person.inviteToken)
                  const showGroupLink = p.group.rsvpMode !== 'COUPLE' || p.id === groupLinkOwner?.id
                  const url = inviteToken ? getPersonUrl(inviteToken) : ''
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#faf6f6] px-3.5 py-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => setEditingPersonId(p.id)} className="text-sm font-semibold text-[#9d1a27] hover:underline">{p.name}</button>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${p.response?.status === 'accepted' ? 'bg-rose-50 text-rose-700' : p.response?.status === 'declined' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                            {p.response?.status === 'accepted' ? 'Confirmé' : p.response?.status === 'declined' ? 'A décliné' : 'En attente'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#7b6e71]">{p.group.label} · {p.group.number}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button type="button" onClick={() => setEditingPersonId(p.id)} className={softButton}>Modifier</button>
                        {inviteToken && showGroupLink ? (
                          <>
                            <a
                              href={`/i/${inviteToken}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e8dadd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#9d1a27] hover:bg-[#f5e8ea]"
                            >
                              <ExternalLink size={13} /> Voir l’invitation
                            </a>
                            <button
                              type="button"
                              onClick={() => copyGuestLink(url)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e8dadd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#9d1a27] hover:bg-[#f5e8ea]"
                            >
                              {copiedUrl === url ? <Check size={13} /> : <Copy size={13} />} {copiedUrl === url ? 'Copié' : 'Copier'}
                            </button>
                            <button
                              type="button"
                              onClick={() => shareGuestLink(p.name, url)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#9d1a27] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7f1724]"
                            >
                              <Share2 size={13} /> Partager
                            </button>
                            <ShareChannels name={p.name} url={url} />
                          </>
                        ) : p.group.rsvpMode === 'COUPLE' && inviteToken ? (
                          <span className="px-2 py-1 text-xs text-[#7b6e71]">Lien partagé avec {groupLinkOwner?.name}</span>
                        ) : (
                          <button
                            type="button"
                            disabled={regenBusyId === p.id}
                            onClick={() => regeneratePersonLink(p.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e8dadd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#9d1a27] hover:bg-[#f5e8ea] disabled:opacity-50"
                          >
                            <RefreshCw size={13} className={regenBusyId === p.id ? 'animate-spin' : ''} /> {regenBusyId === p.id ? 'Génération…' : 'Générer le lien'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={deleteBusyId === `person:${p.id}`}
                          onClick={() => deleteRecord('person', p.id, p.name)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 size={13} /> {deleteBusyId === `person:${p.id}` ? 'Suppression…' : 'Supprimer'}
                        </button>
                      </div>
                    </div>
                  )
                })}
                {currentInvitation.groups.every((g) => g.people.length === 0) && (
                  <p className="py-6 text-center text-sm text-[#7b6e71]">Aucun invité attaché à cette invitation.</p>
                )}
              </div>
            </section>
          </section>
        ) : section === 'Modifier invitation' && current ? (
          <form onSubmit={updateInvitation} className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><button type="button" onClick={()=>setSection('Détail événement')} className="text-xs font-semibold text-[#8c2935]">← Retour à l’invitation</button><h2 className="mt-2 text-2xl font-semibold">Configurer l’invitation</h2><p className="mt-1 text-sm text-[#7b6e71]">Le template s’applique à cette invitation ; le programme et le formulaire RSVP sont partagés par l’événement.</p></div><button className={button}>Enregistrer les modifications</button></div><section className="rounded-2xl border border-[#ede6e7] bg-white p-5"><InvitationTemplatePicker selectedSlug={template} settings={copySettings} program={program}
                guestName={currentInvitation?.groups.flatMap(group => group.people)[0]?.name || 'Nom de l’invité'}
                onSelect={selectTemplate} onOpenPreview={openTemplatePreview}/>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">{Object.entries(copySettings).filter(([key])=>visibleTemplateSetting(key)).map(([key,value])=><label key={key} className="text-sm font-medium">{settingLabels[key]??key}{renderSettingInput(key,value,next=>changeTemplateSetting(key,next))}</label>)}</div>{template==='sifa-rony-photo' && <div className="mt-4"><TemplatePhotoSettings key={template} settings={copySettings} onChange={(key,value)=>setCopySettings(current=>({...current,[key]:value}))}/></div>}
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold text-[#9d1a27]">Aperçu en direct du modèle sélectionné</p>
                <div className="max-h-[65vh] overflow-y-auto rounded-2xl border border-[#ede6e7] bg-[#f4f5f0] p-3">
                  <InvitationTemplateRenderer template={template} settings={copySettings} program={program}
                    guestName={currentInvitation?.groups.flatMap(group => group.people)[0]?.name}/>
                </div>
              </div>
            </section><section className="rounded-2xl border border-[#ede6e7] bg-white p-5"><div className="flex items-center justify-between"><div><h3 className="font-semibold">Programme de l’événement</h3><p className="mt-1 text-xs text-[#7b6e71]">Chaque étape garde sa date, son lieu, ses horaires et ses indications.</p></div><button type="button" onClick={()=>setProgram([...program,{id:crypto.randomUUID(),kind:'custom',title:'Nouvelle étape',description:'',date:'',startTime:'',endTime:'',venue:'',address:'',dressCode:'',decor:''}])} className={softButton}><Plus size={14}/> Ajouter une étape</button></div><div className="mt-4 space-y-3">{program.map((stage,index)=><div key={stage.id} className="rounded-xl border border-[#f0e7e8] bg-[#fcf9f9] p-4"><div className="mb-3 flex items-center justify-between"><b className="text-sm">Étape {index+1}</b><button type="button" disabled={program.length<=1} onClick={()=>removeProgramStage(stage.id)} className="text-xs text-rose-700">Retirer</button></div><div className="grid gap-3 sm:grid-cols-2">{([['title','Nom'],['date','Date'],['startTime','Début'],['endTime','Fin'],['venue','Lieu'],['address','Adresse'],['dressCode','Code vestimentaire'],['decor','Décor'],['description','Détails']] as const).map(([key,label])=><label key={key} className="text-xs font-medium">{label}<input type={key==='date'?'date':key==='startTime'||key==='endTime'?'time':'text'} value={stage[key]} onChange={e=>changeProgramStage(stage.id,key,e.target.value)} className={`${field} mt-1`}/></label>)}<button type="button" disabled={!validEventDate(stage.date)} onClick={()=>setCopySettings(settings=>({...settings,eventDateIso:stage.date,eventDate:formatEventDay(stage.date)}))} className="text-left text-xs font-semibold text-[#9d1a27] disabled:opacity-40">Utiliser cette date sur le faire-part</button>{renderStageAccess(stage)}<PhotoSlot title="Photo du thème (facultative)" value={stage.themeImage||''} onChange={value=>changeProgramStage(stage.id,'themeImage',value)} onRemove={stage.themeImage?()=>changeProgramStage(stage.id,'themeImage',''):undefined}/><StageMapsField value={stage.mapsUrl} venue={stage.venue} address={stage.address} city={copySettings.city} onChange={mapsUrl=>setProgram(stages=>stages.map(item=>item.id===stage.id?{...item,mapsUrl}:item))}/></div></div>)}</div></section><section className="rounded-2xl border border-[#ede6e7] bg-white p-5"><RsvpQuestionBuilder questions={rsvpQuestions} onChange={setRsvpQuestions}/></section><div className="flex flex-wrap gap-3"><button type="button" onClick={()=>setPreview(true)} className={softButton}><Eye size={15}/> Prévisualiser</button><button className={button}>Enregistrer les modifications</button></div></form>
        ) : section === 'Détail invité' && selectedPerson ? (
          <section className="space-y-5 rounded-2xl border border-[#ede6e7] bg-white p-5">
            <button type="button" onClick={() => openGuestList(guestFilter)} className="text-xs font-semibold text-[#8c2935]">← Retour aux invités</button>
            <div>
              <p className="text-sm text-[#7b6e71]">{current?.name}</p>
              <h2 className="mt-1 text-2xl font-semibold">{selectedPerson.name}</h2>
              <p className="mt-1 text-sm text-[#7b6e71]">{selectedPerson.group.label} · {selectedPerson.group.number}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Réponse', selectedPerson.response?.status === 'accepted' ? 'Confirmé' : selectedPerson.response?.status === 'declined' ? 'A décliné' : 'En attente'],
                ['Arrivée', selectedPerson.checkIn ? 'Déjà sur place' : 'Pas encore arrivé'],
                ['Repas', selectedPerson.response?.dietaryPreference],
                ['Boisson', selectedPerson.response?.drinkPreference],
                ['Allergies', selectedPerson.response?.allergies],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-[#faf6f6] p-4">
                  <p className="text-xs text-[#7b6e71]">{label}</p>
                  <p className="mt-1 font-medium">{value || 'Non renseigné'}</p>
                </div>
              ))}
              <div className="rounded-xl bg-[#faf6f6] p-4">
                <p className="mb-2 text-xs text-[#7b6e71]">Table</p>
                {renderStageTables(selectedPerson)}
              </div>
            </div>
            {(current?.rsvpQuestions ?? []).map((question) => {
              const answer = selectedPerson.response?.customAnswers?.[question.id]
              return answer === undefined || answer === null || answer === '' ? null : (
                <div key={question.id} className="rounded-xl bg-[#faf6f6] p-4">
                  <p className="text-xs text-[#7b6e71]">{question.label}</p>
                  <p className="mt-1 font-medium">{Array.isArray(answer) ? answer.join(', ') : String(answer)}</p>
                </div>
              )
            })}
            {current?.invitations.filter((invite) => invite.groups.some((group) => group.id === selectedPerson.group.id)).map((invite) => (
              <button key={invite.id} type="button" onClick={() => { setSelectedInvitationId(invite.id); setSection('Détail invitation') }} className={softButton}>
                Voir l’invitation · {invite.name}
              </button>
            ))}
          </section>
        ) : section === 'Invités' ? (
          <section className="rounded-2xl border border-[#ede6e7] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <button onClick={() => setSection('Invitations')} className="text-xs font-semibold text-[#8c2935]">← Retour aux invitations</button>
                <h2 className="mt-2 text-xl font-semibold">Convives · {current?.name ?? 'Événement'}</h2>
                <label className="mt-3 block text-xs font-medium text-[#7b6e71]">
                  Filtrer les invités
                  <select value={guestFilter} onChange={(e) => setGuestFilter(e.target.value as typeof guestFilter)} className={`${field} mt-1`}>
                    <option value="all">Tous les invités</option>
                    <option value="accepted">Confirmés</option>
                    <option value="pending">En attente</option>
                    <option value="declined">Ont décliné</option>
                    <option value="arrived">Déjà arrivés</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 rounded-xl border border-[#ede6e7] px-3 py-2">
                  <Search size={15} />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un convive" className="w-44 text-sm outline-none" />
                </label>
                {current && current.invitations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setGuestTargetInvitationId(currentInvitation?.id || current.invitations[0].id)
                      setGuestTargetGroupId('')
                      setGuestGroupLabel('')
                      setGuestNames([''])
                      setGuestRsvpMode('SINGLE')
                      setShowAddGuest((v) => !v)
                    }}
                    className={button}
                  >
                    <UserPlus size={15} /> Ajouter un invité
                  </button>
                )}
              </div>
            </div>

            {showAddGuest && current && current.invitations.length > 0 && (() => {
              const targetInvite = current.invitations.find((inv) => inv.id === (guestTargetInvitationId || current.invitations[0].id)) ?? current.invitations[0]
              return (
                <form onSubmit={(e) => addGuestsToExistingInvitation(e, targetInvite.id)} className="mb-5 rounded-2xl border border-[#e8dadd] bg-[#fcf7f8] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <b className="text-sm text-[#34272a]">Ajouter un invité à l’événement « {current.name} »</b>
                    <button type="button" onClick={() => setShowAddGuest(false)} className="text-xs text-[#7b6e71] hover:text-[#34272a]">Fermer</button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-medium text-[#5e4348]">
                      Invitation liée
                      <select
                        value={targetInvite.id}
                        onChange={(e) => { setGuestTargetInvitationId(e.target.value); setGuestTargetGroupId(''); setGuestRsvpMode('SINGLE') }}
                        className={`${field} mt-1`}
                      >
                        {current.invitations.map((inv) => (
                          <option key={inv.id} value={inv.id}>{inv.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-[#5e4348]">
                      Groupe existant (optionnel)
                      <select
                        value={guestTargetGroupId}
                        onChange={(e) => {
                          const nextGroupId = e.target.value
                          setGuestTargetGroupId(nextGroupId)
                          const nextGroup = targetInvite.groups.find((item) => item.id === nextGroupId)
                          setGuestRsvpMode(nextGroup?.rsvpMode ?? 'INDIVIDUAL')
                        }}
                        className={`${field} mt-1`}
                      >
                        <option value="">Créer un nouveau groupe</option>
                        {targetInvite.groups.map((g) => (
                          <option key={g.id} value={g.id} disabled={g.rsvpMode === 'SINGLE' || (g.rsvpMode === 'COUPLE' && g.people.length >= 2)}>{g.label} ({g.number}) · {g.rsvpMode === 'COUPLE' ? 'couple' : g.rsvpMode === 'SINGLE' ? 'célibataire' : 'amis'}</option>
                        ))}
                      </select>
                    </label>
                    {!guestTargetGroupId && (
                      <label className="text-xs font-medium text-[#5e4348]">
                        Nom du groupe (optionnel)
                        <input
                          value={guestGroupLabel}
                          onChange={(e) => setGuestGroupLabel(e.target.value)}
                          placeholder="Ex. Famille, Ami…"
                          className={`${field} mt-1`}
                        />
                      </label>
                    )}
                  </div>
                  {guestTargetGroupId ? (
                    <p className="rounded-lg bg-white p-3 text-xs text-[#7b6e71]">
                      Mode de ce groupe : {guestRsvpMode === 'COUPLE' ? 'couple, lien partagé et réponses individuelles' : guestRsvpMode === 'SINGLE' ? 'célibataire, lien individuel' : 'amis, un lien par personne'}.
                    </p>
                  ) : (
                    <InvitationTypePicker name="guest-rsvp-mode-list" value={guestRsvpMode} onChange={setGuestRsvpMode} />
                  )}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#5e4348]">Nom(s) de(s) l’invité(s)</span>
                      <button type="button" disabled={guestRsvpMode === 'SINGLE' || (guestRsvpMode === 'COUPLE' && guestNames.length + (guestTargetGroupId ? targetInvite.groups.find((item) => item.id === guestTargetGroupId)?.people.length ?? 0 : 0) >= 2)} onClick={() => setGuestNames([...guestNames, ''])} className="inline-flex items-center gap-1 text-xs font-semibold text-[#9d1a27] hover:underline disabled:opacity-40">
                        <Plus size={13} /> Autre personne
                      </button>
                    </div>
                    {guestNames.map((name, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          required
                          value={name}
                          onChange={(e) => setGuestNames(guestNames.map((x, i) => (i === idx ? e.target.value : x)))}
                          placeholder={`Nom complet de l’invité ${idx + 1}`}
                          className={field}
                        />
                        {guestNames.length > 1 && (
                          <button type="button" onClick={() => removeGuestName(idx)} className="rounded-lg p-2 text-[#8f8386] hover:bg-rose-50 hover:text-rose-700" aria-label="Retirer">
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button type="button" onClick={() => setShowAddGuest(false)} className={softButton}>Annuler</button>
                    <button type="submit" disabled={guestBusy} className={button}>{guestBusy ? 'Ajout…' : 'Enregistrer et générer le lien'}</button>
                  </div>
                </form>
              )
            })()}

            <div className="overflow-x-auto">
              <Table className="min-w-[820px]">
                <TableHeader>
                  <TableRow className="border-b text-xs text-[#8f8386]">
                    <TableHead className="py-3">Personne</TableHead>
                    <TableHead>Groupe / référence</TableHead>
                    <TableHead>Réponse</TableHead>
                    <TableHead>Repas, boisson, allergie</TableHead>
                    <TableHead>Arrivée</TableHead>
                    <TableHead>Table</TableHead>
                    <TableHead>Invitation &amp; lien</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => {
                    const inviteToken = getGroupInviteToken(p, p.group)
                    const groupLinkOwner = p.group.people.find((person) => person.inviteToken)
                    const showGroupLink = p.group.rsvpMode !== 'COUPLE' || p.id === groupLinkOwner?.id
                    const url = inviteToken ? getPersonUrl(inviteToken) : ''
                    return (
                      <TableRow key={p.id} className="border-b border-[#efe5e7]">
                        <TableCell className="py-3 font-medium"><button type="button" onClick={() => setEditingPersonId(p.id)} className="text-left text-[#9d1a27] hover:underline">{p.name}</button></TableCell>
                        <TableCell>{p.group.label} · {p.group.number}</TableCell>
                        <TableCell>{p.response?.status === 'accepted' ? 'Confirmé' : p.response?.status === 'declined' ? 'A décliné' : 'En attente'}</TableCell>
                        <TableCell className="max-w-56 text-xs text-[#7b6e71]">{[p.response?.dietaryPreference, p.response?.drinkPreference, p.response?.allergies && `Allergie: ${p.response.allergies}`].filter(Boolean).join(' · ') || '—'}</TableCell>
                        <TableCell>{p.checkIn ? 'Oui' : '—'}</TableCell>
                        <TableCell>{renderStageTables(p)}</TableCell>
                        <TableCell className="py-2">
                          {inviteToken && showGroupLink ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <a
                                href={`/i/${inviteToken}`}
                                target="_blank"
                                rel="noreferrer"
                                title="Voir l’invitation"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#e8dadd] bg-white px-2 py-1 text-xs font-semibold text-[#9d1a27] hover:bg-[#f5e8ea]"
                              >
                                <ExternalLink size={12} /> Voir
                              </a>
                              <button
                                type="button"
                                onClick={() => copyGuestLink(url)}
                                title="Copier le lien"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#e8dadd] bg-white px-2 py-1 text-xs font-semibold text-[#9d1a27] hover:bg-[#f5e8ea]"
                              >
                                {copiedUrl === url ? <Check size={12} /> : <Copy size={12} />} {copiedUrl === url ? 'Copié' : 'Copier'}
                              </button>
                              <button
                                type="button"
                                onClick={() => shareGuestLink(p.name, url)}
                                title="Partager le lien"
                                className="inline-flex items-center gap-1 rounded-lg bg-[#9d1a27] px-2 py-1 text-xs font-semibold text-white hover:bg-[#7f1724]"
                              >
                                <Share2 size={12} /> Partager
                              </button>
                              <ShareChannels name={p.name} url={url} />
                            </div>
                          ) : p.group.rsvpMode === 'COUPLE' && inviteToken ? (
                            <span className="text-xs text-[#7b6e71]">Lien partagé avec {groupLinkOwner?.name}</span>
                          ) : (
                            <button
                              type="button"
                              disabled={regenBusyId === p.id}
                              onClick={() => regeneratePersonLink(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#e8dadd] bg-white px-2 py-1 text-xs font-semibold text-[#9d1a27] hover:bg-[#f5e8ea] disabled:opacity-50"
                            >
                              <RefreshCw size={12} className={regenBusyId === p.id ? 'animate-spin' : ''} /> {regenBusyId === p.id ? 'Génération…' : 'Générer le lien'}
                            </button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              {filtered.length === 0 && <p className="py-8 text-center text-sm text-[#7b6e71]">Aucun convive dans cette liste.</p>}
            </div>
          </section>
        ) : section === 'Paramètres' ? (
          <section id="event-settings" className="space-y-5 rounded-2xl border border-[#ede6e7] bg-white p-5 sm:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9d1a27]">Préférences du compte</p>
              <h2 className="mt-1 text-xl font-semibold">Compte et accès</h2>
              <p className="mt-1 text-sm text-[#7b6e71]">
                Ces réglages concernent votre compte Gather. Pour changer les textes ou le programme, ouvrez votre invitation puis « Modifier le faire-part ».
              </p>
            </div>
            <AdminPreferenceSettings position={preferences.position} theme={preferences.theme}
              onPosition={preferences.changePosition} onTheme={preferences.changeTheme}/>
            <BrowserNotificationSettings controls={browserNotifications}/>
            <section className="rounded-2xl bg-[#faf4f5] p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Quota d’événements</p>
                  <p className="mt-1 text-xs text-[#7b6e71]">
                    {accountMeta?.isAdmin ? 'Compte administrateur' : `Forfait ${accountMeta?.manualPaymentStatus === 'PAID' ? 'actif' : 'en attente de paiement'}`}
                  </p>
                </div>
                <p className="text-2xl font-semibold">
                  {events.length} <span className="text-sm font-normal text-[#7b6e71]">/ {accountMeta?.isAdmin ? '∞' : accountMeta?.maxEvents ?? 1}</span>
                </p>
              </div>
              {!accountMeta?.isAdmin && (
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#f1e4e6]">
                  <div
                    className="h-full rounded-full bg-[#9d1a27]"
                    style={{ width: `${Math.min(100, events.length / Math.max(1, accountMeta?.maxEvents ?? 1) * 100)}%` }}
                  />
                </div>
              )}
              <p className="mt-2 text-xs text-[#7b6e71]">
                {accountMeta?.isAdmin
                  ? 'Votre compte peut créer plusieurs événements.'
                  : `${Math.max(0, (accountMeta?.maxEvents ?? 1) - events.length)} événement(s) disponible(s) sur ${accountMeta?.maxEvents ?? 1}.`}
              </p>
            </section>
            <div className="grid gap-5 xl:grid-cols-2">
              <section className="rounded-2xl border border-[#ede6e7] p-5">
                <h3 className="font-semibold">Profil organisateur</h3>
                <form onSubmit={saveProfile} className="mt-4 space-y-3">
                  <label className="block text-sm font-medium">
                    Nom affiché
                    <input required value={profileName} onChange={(e) => setProfileName(e.target.value)} className={`${field} mt-1.5`} />
                  </label>
                  <button className={button}>Enregistrer le nom</button>
                </form>
              </section>
              <section className="rounded-2xl border border-[#ede6e7] p-5">
                <h3 className="font-semibold">Sécurité du compte</h3>
                <form onSubmit={changePassword} className="mt-4 space-y-3">
                  <label className="block text-sm font-medium">
                    Mot de passe actuel
                    <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={`${field} mt-1.5`} />
                  </label>
                  <label className="block text-sm font-medium">
                    Nouveau mot de passe
                    <input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={`${field} mt-1.5`} />
                  </label>
                  <button className={button}>Changer le mot de passe</button>
                </form>
              </section>
            </div>
            <section className="rounded-2xl border border-[#ede6e7] p-5">
              <h3 className="font-semibold">Nom d’utilisateur</h3>
              <p className="mt-1 text-sm text-[#7b6e71]">L’adresse e-mail est utilisée pour vous connecter à votre compte organisateur.</p>
              <form onSubmit={changeEmail} className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Nouvelle adresse e-mail
                  <input required type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={`${field} mt-1.5`} />
                </label>
                <label className="block text-sm font-medium">
                  Mot de passe actuel
                  <input required type="password" autoComplete="current-password" value={emailCurrentPassword} onChange={(e) => setEmailCurrentPassword(e.target.value)} className={`${field} mt-1.5`} />
                </label>
                <div className="sm:col-span-2">
                  <button disabled={emailBusy} className={`${button} disabled:cursor-not-allowed disabled:opacity-60`}>
                    {emailBusy ? 'Modification…' : 'Changer le nom d’utilisateur'}
                  </button>
                </div>
              </form>
            </section>
            <section className="rounded-2xl border border-[#ede6e7] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold">Application mobile</h3>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-[#7b6e71]">
                    Scannez ce QR dans Gather Mobile pour configurer l’adresse de ce serveur. Connectez-vous ensuite avec votre compte organisateur.
                  </p>
                  <button type="button" onClick={makeMobilePairingQr} className={`${button} mt-4`}>
                    <QrCode size={16} /> Générer le QR de connexion
                  </button>
                  <button type="button" onClick={() => { setMobilePairingQr(''); setSection('Vue générale') }} className={`${softButton} mt-4 ml-2`}>
                    Retour au tableau de bord
                  </button>
                </div>
                {mobilePairingQr && <img src={mobilePairingQr} alt="QR de configuration de Gather Mobile" className="h-44 w-44 rounded-xl border p-2" />}
              </div>
            </section>
            <p className="text-xs text-[#8f8386]">L’apparence suit automatiquement le thème clair ou sombre de votre appareil.</p>
          </section>
        ) : (
          <>
            <div id="invitation-overview" className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{current?.name ?? 'Votre espace'}</h2>
                <p className="mt-1 text-sm text-[#7b6e71]">
                  Suivez les réponses de vos invités en un coup d’œil.
                </p>
              </div>
              {current && (
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs text-[#7b6e71]">
                  <CalendarDays size={14} />
                  {current.slug}
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {(
                [
                  [UsersRound, 'Invités', people.length, 'dans la liste'],
                  [
                    Check,
                    'Confirmés',
                    yes.length,
                    `${people.length ? Math.round((yes.length / people.length) * 100) : 0}% du total`,
                  ],
                  [Clock3, 'En attente', pending.length, 'à relancer'],
                  [ScanLine, 'Arrivés', arrived.length, 'check-ins validés'],
                ] as const
              ).map(([Icon, label, value, sub]) => (
                <button
                  type="button"
                  key={label}
                  onClick={() => openGuestList(label === 'Confirmés' ? 'accepted' : label === 'En attente' ? 'pending' : label === 'Arrivés' ? 'arrived' : 'all')}
                  className="rounded-2xl border border-[#ede6e7] bg-white p-5 text-left transition hover:border-[#9d1a27] hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-[#7b6e71]">{label}</span>
                    <Icon size={18} className="text-[#9d1a27]" />
                  </div>
                  <p className="mt-4 text-3xl font-semibold tracking-tight">{value}</p>
                  <p className="mt-1 text-xs text-[#8f8386]">{sub}</p>
                  <span className="mt-3 block text-xs font-semibold text-[#9d1a27]">Voir la liste →</span>
                </button>
              ))}
            </div>

            {current && <section className="my-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-lg font-semibold">Aperçu des invitations</h2>
                  <p className="mt-1 text-sm text-[#7b6e71]">Identifiez le modèle de chaque invitation et ouvrez son aperçu.</p></div>
                <button type="button" onClick={() => setSection('Invitations')} className={softButton}>Toutes les invitations</button>
              </div>
              {current.invitations.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {current.invitations.map((invite) => renderInvitationCard(invite))}
              </div> : <p className="rounded-xl border border-dashed p-5 text-sm text-[#7b6e71]">Aucune invitation pour cet événement.</p>}
            </section>}

            <RsvpStatsPanel
              questions={current?.rsvpQuestions ?? []}
              confirmedPeople={yes}
              responseCounts={{
                invited: people.length,
                confirmed: yes.length,
                declined: people.filter((person) => person.response?.status === 'declined').length,
                pending: pending.length,
                checkedIn: arrived.length,
              }}
              onEditQuestions={() => {
                setSection('Modifier invitation')
                setPreview(false)
              }}
            />

            <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
              <section id="guest-list" className="rounded-2xl border border-[#ede6e7] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">Liste des invités</h3>
                    <p className="mt-1 text-xs text-[#8f8386]">
                      Réponses, préférences et attribution des tables
                    </p>
                  </div>
                  <label className="flex items-center gap-2 rounded-xl border border-[#ede6e7] px-3 py-2">
                    <Search size={15} className="text-[#8f8386]" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Rechercher"
                      className="w-28 text-sm outline-none"
                    />
                  </label>
                </div>

                <div className="mt-4">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Personne</TableHead><TableHead>Groupe</TableHead><TableHead>Réponse</TableHead><TableHead>Arrivée</TableHead><TableHead>Action</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {people.filter((person) => `${person.name} ${person.group.label} ${person.group.number}`.toLowerCase().includes(query.trim().toLowerCase())).map((person) => (
                        <TableRow key={person.id}>
                          <TableCell className="font-semibold">{person.name}</TableCell>
                          <TableCell>{person.group.label} · {person.group.number}</TableCell>
                          <TableCell>{person.response?.status === 'accepted' ? 'Confirmé' : person.response?.status === 'declined' ? 'A décliné' : 'En attente'}</TableCell>
                          <TableCell>{person.checkIn ? 'Sur place' : '—'}</TableCell>
                          <TableCell><button type="button" onClick={() => setEditingPersonId(person.id)} className={softButton}>Modifier</button></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {!people.filter((person) => `${person.name} ${person.group.label} ${person.group.number}`.toLowerCase().includes(query.trim().toLowerCase())).length &&
                    <p className="py-8 text-center text-sm text-[#8f8386]">Aucun invité à afficher.</p>}
                </div>
                </section>

              <aside className="space-y-5">
                <section className="rounded-2xl bg-[#4a1018] p-5 text-white">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Réponses reçues</h3>
                    <ArrowUpRight size={17} />
                  </div>
                  <div className="mt-5 flex items-end gap-2">
                    <strong className="text-4xl">
                      {people.length
                        ? Math.round(
                            ((yes.length +
                              people.filter((p) => p.response?.status === 'declined').length) /
                              people.length) *
                              100,
                          )
                        : 0}
                      %
                    </strong>
                    <span className="pb-1 text-xs text-[#ead9dc]">du total des invités</span>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-[#ead0d4]"
                      style={{
                        width: `${
                          people.length
                            ? ((yes.length +
                                people.filter((p) => p.response?.status === 'declined').length) /
                                people.length) *
                              100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="mt-3 flex justify-between text-xs text-[#ead9dc]">
                    <span>{yes.length} présents</span>
                    <span>{people.length - yes.length - pending.length} déclins</span>
                  </div>
                </section>

                <section className="rounded-2xl border border-[#ede6e7] bg-white p-5">
                  <h3 className="font-semibold">Résumé réception</h3>
                  <div className="mt-4 space-y-3 text-sm">
                    {(
                      [
                        [
                          Utensils,
                          'Préférences repas',
                          yes.filter((p) => p.response?.dietaryPreference).length,
                        ],
                        [
                          Wine,
                          'Boissons renseignées',
                          yes.filter((p) => p.response?.drinkPreference).length,
                        ],
                        [
                          Table2,
                          'Tables attribuées',
                          new Set((current?.groups ?? []).flatMap((g) => g.people.map((p) => p.table)).filter(Boolean)).size,
                        ],
                      ] as const
                    ).map(([Icon, label, count]) => (
                      <div className="flex items-center justify-between" key={label}>
                        <span className="flex items-center gap-2 text-[#7b6e71]">
                          <Icon size={16} />
                          {label}
                        </span>
                        <b>{count}</b>
                      </div>
                    ))}
                  </div>
                  <a href="/scan" className={`${button} mt-5 w-full`}>
                    <ScanLine size={16} /> Ouvrir le check-in
                  </a>
                </section>
              </aside>
            </div>

            
          </>
        )}

        {readPreviewInvitation && <InvitationReadPreview invitation={readPreviewInvitation} program={current?.program ?? []} onClose={() => setReadPreviewId('')}/>}
        {editingPerson && <GuestEditSidebar key={editingPerson.id} guest={editingPerson} groups={editingGroups}
          stages={current?.program ?? []} seatOptions={seatOptions} onClose={() => setEditingPersonId('')}
          onSave={(values) => saveGuest(editingPerson.id, values)} onReset={() => resetGuest(editingPerson.id)} />}
        {preview && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Aperçu du faire-part"
            onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(false) }}
            className="fixed inset-0 z-[100] overflow-y-auto bg-[#241115e8] p-3 backdrop-blur-sm sm:p-6"
          >
            <div className={`mx-auto my-2 overflow-hidden border border-white/15 bg-[#f5f3ee] shadow-2xl transition-[max-width] duration-300 ${previewDevice === 'mobile' ? 'max-w-[430px] rounded-[32px]' : 'max-w-6xl rounded-[24px]'}`}>
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#eee5e6] bg-white/95 px-4 py-3 backdrop-blur sm:px-5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#9d1a27]">
                    Aperçu du faire-part ·{' '}
                    {invitationTemplates.find((t) => t.slug === template)?.name ?? template}
                  </p>
                  <p className="mt-1 text-xs text-[#83796d]">
                    Les changements du formulaire sont affichés immédiatement.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-xl border border-[#e9dfe1] bg-[#faf6f6] p-1" aria-label="Format de prévisualisation">
                    <button type="button" aria-pressed={previewDevice === 'desktop'} onClick={() => setPreviewDevice('desktop')} className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold ${previewDevice === 'desktop' ? 'bg-white text-[#9d1a27] shadow-sm' : 'text-[#7b6e71]'}`}><Monitor size={14}/> Bureau</button>
                    <button type="button" aria-pressed={previewDevice === 'mobile'} onClick={() => setPreviewDevice('mobile')} className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold ${previewDevice === 'mobile' ? 'bg-white text-[#9d1a27] shadow-sm' : 'text-[#7b6e71]'}`}><Smartphone size={14}/> Mobile</button>
                  </div>
                  <button type="button" onClick={() => setPreview(false)} className="rounded-xl bg-[#4a1018] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#7f1724]">Fermer</button>
                </div>
              </div>
              <div className={`max-h-[calc(100dvh-100px)] overflow-y-auto p-3 sm:p-6 ${previewDevice === 'mobile' ? 'mx-auto max-w-[390px] rounded-b-[28px] bg-[#faf4ea]' : 'bg-[#f7f1f2]'}`}>
                <InvitationTemplateRenderer
                  template={template}
                  settings={copySettings}
                  program={program}
                  guestName={members.find((member) => member.trim())?.trim() || undefined}
                  invitationNumber={number}
                  invitationLabel={group || undefined}
                  rsvpSlot={<InvitationRsvpPreview questions={rsvpQuestions} />}
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}
