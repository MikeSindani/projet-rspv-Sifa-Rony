import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import { InvitationTemplateRenderer } from '../components/InvitationTemplateRenderer'
import type { RsvpAnswersMap, RsvpQuestion } from '../lib/rsvp-questions'
import { invitationColor } from '../lib/invitation-color'

export const Route = createFileRoute('/i/$token')({ component: PersonalInvite })

type ProgramStage = {
  id: string
  requiresQr?: boolean
  usesTables?: boolean
  kind: string
  title: string
  date: string
  startTime: string
  endTime: string
  venue: string
  address: string
  mapsUrl?: string
  dressCode: string
  decor: string
  description: string
}

type InviteResponse = {
  status: string
  attendingEvents: string[]
  customAnswers?: RsvpAnswersMap
  dietaryPreference?: string | null
  allergies?: string | null
  drinkPreference?: string | null
}

type InvitePerson = {
  id: string
  name: string
  table?: string | null
  seats?: { stageId: string; label: string }[]
  attendedStageIds?: string[]
  checkedIn?: boolean
  checkedInAt?: string | null
  ticketToken?: string | null
  response?: InviteResponse | null
}

type Invite = {
  event: {
    name: string
    template: string
    settings: Record<string, string>
    rsvpQuestions?: RsvpQuestion[]
    program: ProgramStage[]
    wallet?: { apple: boolean; google: boolean }
  }
  invitation: { number: string; label: string; rsvpMode?: string; table?: string | null }
  person: InvitePerson
  people?: InvitePerson[]
}

function PersonalInvite() {
  const { token } = Route.useParams()
  const [invite, setInvite] = useState<Invite | null>(null)
  const [error, setError] = useState('')
  const [savedNotice, setSavedNotice] = useState('')
  const [qr, setQr] = useState('')
  const [status, setStatus] = useState('accepted')
  const [diet, setDiet] = useState('')
  const [allergies, setAllergies] = useState('')
  const [drink, setDrink] = useState('')
  const [customAnswers, setCustomAnswers] = useState<RsvpAnswersMap>({})
  const [busy, setBusy] = useState(false)
  const [selectedStages, setSelectedStages] = useState<string[]>([])
  const [showRsvpForm, setShowRsvpForm] = useState(false)
  const [activePersonId, setActivePersonId] = useState('')

  const activePerson =
    invite?.people?.find((person) => person.id === activePersonId) ?? invite?.person
  const activeToken = activePerson?.ticketToken ?? token
  const remainingQrStages = invite?.event.program.filter((stage) =>
    stage.requiresQr && !activePerson?.attendedStageIds?.includes(stage.id)) ?? []

  useEffect(() => {
    fetch(`/api/invitations/${token}`)
      .then(async (r) => {
        if (!r.ok) {
          const data = await r.json().catch(() => ({}))
          throw new Error(data.error ?? 'Lien d’invitation invalide ou expiré')
        }
        return r.json()
      })
      .then(async (data: Invite) => {
        setInvite(data)
        setActivePersonId(data.person.id)
        setSelectedStages(
          data.person.response?.attendingEvents ?? data.event.program.map((stage) => stage.id),
        )
        setStatus(data.person.response?.status ?? 'accepted')
        setDiet(data.person.response?.dietaryPreference ?? '')
        setAllergies(data.person.response?.allergies ?? '')
        setDrink(data.person.response?.drinkPreference ?? '')
        setCustomAnswers(data.person.response?.customAnswers ?? {})
        if (data.person.response?.status === 'accepted') {
          const ticketToken = data.people?.find((person) => person.id === data.person.id)?.ticketToken ?? token
          const ticketUrl = ticketToken === token
            ? location.href
            : new URL(`/i/${ticketToken}`, location.origin).toString()
          setQr(await QRCode.toDataURL(ticketUrl, {
            width: 240,
            margin: 2,
            color: { dark: invitationColor(data.event.settings.accentColor), light: '#ffffff' },
          }))
        }
      })
      .catch((e) => setError(e.message))
  }, [token])

  useEffect(() => {
    let active = true
    async function refreshArrival() {
      try {
        const response = await fetch(`/api/invitations/${token}`, { cache: 'no-store' })
        if (!response.ok) return
        const latest: Invite = await response.json()
        if (!active) return
        setInvite((current) => current ? {
          ...current,
          invitation: { ...current.invitation, table: latest.invitation.table },
          person: current.person.id === latest.person.id
            ? { ...current.person, table: latest.person.table, seats: latest.person.seats, attendedStageIds: latest.person.attendedStageIds, checkedIn: latest.person.checkedIn, checkedInAt: latest.person.checkedInAt }
            : current.person,
          people: current.people?.map((person) => {
            const updated = latest.people?.find((item) => item.id === person.id)
            return updated ? { ...person, table: updated.table, seats: updated.seats, attendedStageIds: updated.attendedStageIds, checkedIn: updated.checkedIn, checkedInAt: updated.checkedInAt } : person
          }),
        } : current)
      } catch {
        // La prochaine actualisation réessaiera.
      }
    }
    const timer = window.setInterval(refreshArrival, 15000)
    window.addEventListener('focus', refreshArrival)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshArrival)
    }
  }, [token])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setSavedNotice('')
    try {
      const r = await fetch(`/api/invitations/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          personId: activePerson?.id,
          attendingEvents: selectedStages,
          customAnswers,
          dietaryPreference: diet,
          allergies,
          drinkPreference: drink,
        }),
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error)
      setSavedNotice(status === 'accepted'
        ? `La présence de ${activePerson?.name ?? 'la personne invitée'} est confirmée. Voici son billet personnel.`
        : 'Votre réponse a bien été enregistrée.')
      const savedResponse: InviteResponse = {
        status,
        attendingEvents: selectedStages,
        customAnswers,
        dietaryPreference: diet,
        allergies,
        drinkPreference: drink,
      }
      setInvite((current) =>
        current
          ? {
              ...current,
              person: current.person.id === activePerson?.id
                ? { ...current.person, response: savedResponse }
                : current.person,
              people: current.people?.map((person) =>
                person.id === activePerson?.id ? { ...person, response: savedResponse } : person,
              ),
            }
          : current,
      )
      setShowRsvpForm(false)
      if (status === 'accepted') {
        const ticketToken = activePerson?.ticketToken ?? token
        const ticketUrl = new URL(`/i/${ticketToken}`, location.origin).toString()
        setQr(await QRCode.toDataURL(ticketUrl, {
          width: 240,
          margin: 2,
          color: { dark: invitationColor(invite?.event.settings.accentColor), light: '#ffffff' },
        }))
      } else {
        setQr('')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur lors de la réponse')
    } finally {
      setBusy(false)
    }
  }

  const questions = invite?.event.rsvpQuestions ?? []
  const accentColor = invitationColor(invite?.event.settings.accentColor)

  function openRsvpForm() {
    setShowRsvpForm(true)
    setError('')
    setTimeout(() => document.getElementById('rsvp-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0)
  }

  async function answerForPerson(personId: string) {
    const person = invite?.people?.find((item) => item.id === personId) ?? invite?.person
    if (!person || !invite) return
    setActivePersonId(person.id)
    setSelectedStages(person.response?.attendingEvents ?? invite.event.program.map((stage) => stage.id))
    setStatus(person.response?.status ?? 'accepted')
    setDiet(person.response?.dietaryPreference ?? '')
    setAllergies(person.response?.allergies ?? '')
    setDrink(person.response?.drinkPreference ?? '')
    setCustomAnswers(person.response?.customAnswers ?? {})
    if (person.response?.status === 'accepted') {
      const ticketToken = person.ticketToken ?? token
      setQr(await QRCode.toDataURL(new URL(`/i/${ticketToken}`, location.origin).toString(), {
        width: 240,
        margin: 2,
        color: { dark: invitationColor(invite.event.settings.accentColor), light: '#ffffff' },
      }))
    } else {
      setQr('')
    }
    openRsvpForm()
  }

  function returnToInvitation() {
    setShowRsvpForm(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main className="min-h-screen text-[#231f20]">
      {!invite ? (
        <section className="mx-auto max-w-xl px-4 py-12">
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
              {error}
            </p>
          )}
          {!error && <p className="text-center">Chargement…</p>}
        </section>
      ) : (
        <InvitationTemplateRenderer
          template={invite.event.template}
          settings={invite.event.settings}
          program={invite.event.program.map((stage) => ({
            ...stage,
            table: activePerson?.seats?.find((seat) => seat.stageId === stage.id)?.label,
          }))}
          guestName={invite.people?.map((person) => person.name).join(' & ') ?? invite.person.name}
          invitationNumber={invite.invitation.number}
          invitationLabel={invite.invitation.label}
          rsvpStatus={activePerson?.response?.status}
          onConfirm={!showRsvpForm && !activePerson?.checkedIn ? openRsvpForm : undefined}
          rsvpSlot={
            <div className="space-y-6">
              {error && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                  {error}
                </p>
              )}
              {savedNotice && (
                <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
                  {savedNotice}
                </p>
              )}
              {showRsvpForm ? (
                <>
                  <header className="text-center">
                    <button
                      type="button"
                      onClick={returnToInvitation}
                      className="mb-5 text-sm font-medium underline underline-offset-4"
                      style={{ color: accentColor }}
                    >
                      ← Retour à mon invitation
                    </button>
                    <p className="font-serif text-xs uppercase tracking-[0.22em]" style={{ color: accentColor }}>
                      Votre réponse personnelle
                    </p>
                    <h2 className="mt-2 font-serif text-3xl sm:text-4xl">{activePerson?.name}</h2>
                    <p className="mt-2 text-sm text-[#6a6054]">{invite.event.name}</p>
                  </header>
                  <form id="rsvp-form" onSubmit={submit} className="space-y-6">
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#e6dccb] bg-[#fcfaf6] px-4 py-3 text-sm font-medium">
                  <input
                    type="radio"
                    name="status"
                    value="accepted"
                    checked={status === 'accepted'}
                    onChange={() => setStatus('accepted')}
                  />
                  Oui, je serai présent(e)
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#e6dccb] bg-[#fcfaf6] px-4 py-3 text-sm font-medium">
                  <input
                    type="radio"
                    name="status"
                    value="declined"
                    checked={status === 'declined'}
                    onChange={() => setStatus('declined')}
                  />
                  Je ne pourrai pas
                </label>
              </fieldset>

              {status === 'accepted' && (
                <>
                  <fieldset className="space-y-3">
                    <legend className="mb-2 font-semibold">
                      À quelles étapes serez-vous présent(e) ?
                    </legend>
                    {invite.event.program.map((stage) => (
                      <label
                        key={stage.id}
                        className="block cursor-pointer rounded-xl border border-[var(--invite-accent)]/25 bg-[#faf7f2] p-4"
                      >
                        <input
                          type="checkbox"
                          checked={selectedStages.includes(stage.id)}
                          onChange={(e) =>
                            setSelectedStages(
                              e.target.checked
                                ? [...selectedStages, stage.id]
                                : selectedStages.filter((id) => id !== stage.id),
                            )
                          }
                          className="mr-2"
                        />
                        <strong>{stage.title}</strong>
                        <span className="mt-1 block pl-6 text-sm text-[#5d5449]">
                          {new Date(`${stage.date}T12:00:00`).toLocaleDateString('fr-FR')} ·{' '}
                          {stage.startTime}
                          {stage.endTime ? ` – ${stage.endTime}` : ''} · {stage.venue}
                          {stage.address ? ` · ${stage.address}` : ''}
                        </span>
                        {stage.dressCode && (
                          <span className="block pl-6 text-sm text-[#7a6445]">
                            Tenue : {stage.dressCode}
                          </span>
                        )}
                        {stage.decor && (
                          <span className="block pl-6 text-sm text-[#7a6445]">
                            Décor : {stage.decor}
                          </span>
                        )}
                        {stage.description && (
                          <span className="block pl-6 text-sm text-[#6a6054]">
                            {stage.description}
                          </span>
                        )}
                      </label>
                    ))}
                  </fieldset>

                  {questions.length > 0 ? (
                    <div className="space-y-5">
                      {questions.map((q) => {
                        const value = customAnswers[q.id]
                        return (
                          <div
                            key={q.id}
                            className="rounded-2xl border border-[#eadfcf] bg-[#fcfaf6] p-4"
                          >
                            <p className="text-sm font-semibold text-[#2d251d]">
                              {q.label}
                              {q.required && <span className="ml-1 text-[#a65b32]">*</span>}
                            </p>

                            {q.type === 'single_choice' && (
                              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                {q.options.map((opt) => (
                                  <label
                                    key={opt}
                                    className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                                      value === opt
                                        ? 'border-[var(--invite-accent)] bg-white font-medium shadow-xs'
                                        : 'border-[#e6dccb] bg-white/60 hover:bg-white'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`q-${q.id}`}
                                      checked={value === opt}
                                      onChange={() =>
                                        setCustomAnswers({ ...customAnswers, [q.id]: opt })
                                      }
                                    />
                                    {opt}
                                  </label>
                                ))}
                              </div>
                            )}

                            {q.type === 'multiple_choice' && (
                              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                {q.options.map((opt) => {
                                  const selected = Array.isArray(value) ? value : []
                                  const checked = selected.includes(opt)
                                  return (
                                    <label
                                      key={opt}
                                      className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                                        checked
                                          ? 'border-[var(--invite-accent)] bg-white font-medium shadow-xs'
                                          : 'border-[#e6dccb] bg-white/60 hover:bg-white'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          const next = e.target.checked
                                            ? [...selected, opt]
                                            : selected.filter((item) => item !== opt)
                                          setCustomAnswers({ ...customAnswers, [q.id]: next })
                                        }}
                                      />
                                      {opt}
                                    </label>
                                  )
                                })}
                              </div>
                            )}

                            {q.type === 'boolean' && (
                              <div className="mt-3 flex gap-3">
                                {[
                                  { label: 'Oui', val: true },
                                  { label: 'Non', val: false },
                                ].map((choice) => (
                                  <button
                                    key={choice.label}
                                    type="button"
                                    onClick={() =>
                                      setCustomAnswers({ ...customAnswers, [q.id]: choice.val })
                                    }
                                    className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                                      value === choice.val
                                        ? 'border-[var(--invite-accent)] bg-[var(--invite-accent)] text-white'
                                        : 'border-[#e6dccb] bg-white text-[#3b332b]'
                                    }`}
                                  >
                                    {choice.label}
                                  </button>
                                ))}
                              </div>
                            )}

                            {q.type === 'text' && (
                              <input
                                type="text"
                                required={q.required}
                                value={typeof value === 'string' ? value : ''}
                                onChange={(e) =>
                                  setCustomAnswers({ ...customAnswers, [q.id]: e.target.value })
                                }
                                placeholder={q.placeholder ?? 'Votre réponse…'}
                                className="mt-3 w-full rounded-xl border border-[#dfd3bf] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--invite-accent)]"
                              />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <>
                      <label className="block text-sm font-medium">
                        Préférence alimentaire
                        <input
                          className="mt-1 w-full rounded-xl border border-[#dfd3bf] p-3"
                          value={diet}
                          onChange={(e) => setDiet(e.target.value)}
                          placeholder="Ex. végétarien, peu sucré…"
                        />
                      </label>
                      <label className="block text-sm font-medium">
                        Allergies ou intolérances
                        <input
                          className="mt-1 w-full rounded-xl border border-[#dfd3bf] p-3"
                          value={allergies}
                          onChange={(e) => setAllergies(e.target.value)}
                        />
                      </label>
                      <label className="block text-sm font-medium">
                        Boissons souhaitées
                        <input
                          className="mt-1 w-full rounded-xl border border-[#dfd3bf] p-3"
                          value={drink}
                          onChange={(e) => setDrink(e.target.value)}
                        />
                      </label>
                    </>
                  )}
                </>
              )}

              <button
                disabled={busy}
                className="w-full rounded-xl bg-[var(--invite-accent)] p-4 font-semibold text-white transition hover:brightness-90 disabled:opacity-60"
              >
                {busy ? 'Enregistrement…' : 'Enregistrer ma réponse'}
              </button>
                  </form>
                </>
              ) : (
                <section className="space-y-5 text-center">
                  {invite.people && invite.people.length > 1 ? (
                    <>
                      <header>
                        <p className="font-serif text-xs uppercase tracking-[0.2em]" style={{ color: accentColor }}>
                          Invitation du couple
                        </p>
                        <h2 className="mt-2 font-serif text-3xl sm:text-4xl">{invite.people.map((person) => person.name).join(' & ')}</h2>
                        <p className="mt-2 text-sm text-[#6a6054]">Un lien partagé, avec une réponse RSVP personnelle pour chacun.</p>
                      </header>
                      <div className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-2">
                        {invite.people.map((person) => (
                          <article key={person.id} className="rounded-2xl border border-[var(--invite-accent)]/20 bg-white/80 p-5 text-left">
                            <h3 className="font-serif text-xl">{person.name}</h3>
                            <p className="mt-2 text-sm text-[#6a6054]">
                              {person.response?.status === 'accepted'
                                ? 'Présence confirmée.'
                                : person.response?.status === 'declined'
                                  ? 'A indiqué ne pas pouvoir venir.'
                                  : 'Réponse en attente.'}
                            </p>
                            <button
                              type="button"
                              onClick={() => void answerForPerson(person.id)}
                              className="mt-4 w-full rounded-xl px-4 py-3 text-sm font-semibold text-white transition hover:brightness-90"
                              style={{ backgroundColor: accentColor }}
                            >
                              {person.response ? `Modifier la réponse de ${person.name}` : `Répondre pour ${person.name}`}
                            </button>
                          </article>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mx-auto max-w-xl rounded-2xl border border-[var(--invite-accent)]/20 bg-white/75 p-5 sm:p-7">
                        <p className="font-serif text-xs uppercase tracking-[0.2em]" style={{ color: accentColor }}>
                          Votre invitation personnelle
                        </p>
                        <h2 className="mt-2 font-serif text-3xl sm:text-4xl">{activePerson?.name}</h2>
                        <p className="mt-2 text-sm text-[#6a6054]">{invite.event.name}</p>
                        {activePerson?.response?.status && (
                          <p className="mt-3 text-sm font-semibold" style={{ color: accentColor }}>
                            {activePerson.response.status === 'accepted'
                              ? 'Votre présence est confirmée.'
                              : 'Vous avez indiqué ne pas pouvoir venir.'}
                          </p>
                        )}
                      </div>
                      {!activePerson?.checkedIn && <button
                        type="button"
                        onClick={openRsvpForm}
                        className="w-full rounded-xl px-5 py-4 font-semibold text-white shadow-lg transition hover:brightness-90 sm:w-auto sm:min-w-64"
                        style={{ backgroundColor: accentColor }}
                      >
                        {activePerson?.response ? 'Modifier ma réponse' : 'Confirmer ma présence'}
                      </button>}
                    </>
                  )}

                  {qr && remainingQrStages.length > 0 && activePerson?.response?.status === 'accepted' && (
                    <div className="mx-auto max-w-xl rounded-2xl border border-[var(--invite-accent)]/25 bg-white/80 p-4 sm:p-6">
                      <p className="font-semibold">Votre billet personnel</p>
                      <p className="mt-1 text-sm text-[#6a6054]">Présentez ce QR code à l’accueil des cérémonies concernées.</p>
                      <p className="mt-1 text-xs text-[#6a6054]">{remainingQrStages.map((stage) => stage.title).join(' · ')}</p>
                      <img src={qr} alt="QR code personnel" className="mx-auto mt-3 h-56 w-56 max-w-full" />
                      <p className="mt-2 text-sm text-[#6a6054]">
                        {activePerson.name} · {invite.invitation.number}
                      </p>
                      <div className="mt-5 grid gap-2 sm:grid-cols-2">
                        {invite.event.wallet?.google ? (
                          <a
                            href={`/api/invitations/${activeToken}/wallet/google`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-xl px-4 py-3 text-sm font-semibold text-white transition hover:brightness-90"
                            style={{ backgroundColor: accentColor }}
                          >
                            Ajouter à Google Wallet
                          </a>
                        ) : (
                          <p className="rounded-xl bg-[#f7f2f0] px-3 py-3 text-xs text-[#72565a]">
                            Google Wallet sera disponible après configuration.
                          </p>
                        )}
                        {invite.event.wallet?.apple ? (
                          <a
                            href={`/api/invitations/${activeToken}/wallet/apple`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-xl border border-[#d8c8c8] bg-white px-4 py-3 text-sm font-semibold text-[#302326] transition hover:bg-[#faf5f5]"
                          >
                            Ajouter à Apple Wallet
                          </a>
                        ) : (
                          <p className="rounded-xl bg-[#f7f2f0] px-3 py-3 text-xs text-[#72565a]">
                            Apple Wallet sera disponible après configuration.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                  {activePerson?.checkedIn && (
                    <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center text-emerald-900">
                      <p className="text-lg font-semibold">Bienvenue, {activePerson.name} !</p>
                      <p className="mt-1 text-sm">Déjà sur place · Entrée confirmée</p>
                      {invite.event.program.filter((stage) => activePerson.attendedStageIds?.includes(stage.id)).map((stage) =>
                        <p key={stage.id} className="mt-2 text-sm">{stage.title}{activePerson.seats?.find((seat) => seat.stageId === stage.id) ? ` · ${activePerson.seats.find((seat) => seat.stageId === stage.id)?.label}` : ''}</p>)}
                    </div>
                  )}
                </section>
              )}
            </div>
          }
        />
      )}
    </main>
  )
}
