import { useEffect, useState, type FormEvent } from 'react'
import {
  Check,
  Copy,
  CreditCard,
  Eye,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'

type OrganizerRow = {
  id: string
  name: string
  email: string
  maxEvents: number
  accessStatus: string
  manualPaymentStatus: string
  manualPaymentNote: string
  createdAt: string
  _count: { ownedEvents: number }
}

const field =
  'w-full rounded-xl border border-[#e9dfe1] bg-[#fffdfd] px-3.5 py-2.5 text-sm text-[#2d2426] placeholder:text-[#a99da0] outline-none transition focus:border-[#b34854] focus:bg-white focus:ring-4 focus:ring-[#9d1a27]/10'
const button =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#9d1a27] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#7f1724] disabled:opacity-60'

export function SuperAdminPanel() {
  const [organizers, setOrganizers] = useState<OrganizerRow[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [maxEvents, setMaxEvents] = useState(1)
  const [paymentStatus, setPaymentStatus] = useState('PAID')
  const [paymentNote, setPaymentNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [createdCreds, setCreatedCreds] = useState<{
    name: string
    email: string
    password: string
  } | null>(null)
  const [copied, setCopied] = useState(false)
  const [accountView, setAccountView] = useState<any>(null)

  const load = () =>
    fetch('/api/superadmin/organizers')
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: OrganizerRow[]) => setOrganizers(rows))
      .catch(() => {})

  useEffect(() => {
    load()
  }, [])

  async function createOrganizer(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const r = await fetch('/api/superadmin/organizers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          maxEvents,
          manualPaymentStatus: paymentStatus,
          manualPaymentNote: paymentNote,
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) {
        setError(d.error ?? d.message ?? `Échec de la création (HTTP ${r.status})`)
      } else {
        setCreatedCreds({ name, email, password })
        setName('')
        setEmail('')
        setPassword('')
        setMaxEvents(1)
        setPaymentNote('')
        setNotice('Compte organisateur créé avec succès.')
        await load()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur réseau lors de la création.')
    } finally {
      setBusy(false)
    }
  }

  function generatePassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@$%'
    const bytes = new Uint8Array(18)
    crypto.getRandomValues(bytes)
    setPassword(Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join(''))
  }

  async function updateOrganizer(
    userId: string,
    patch: {
      maxEvents?: number
      accessStatus?: string
      manualPaymentStatus?: string
      manualPaymentNote?: string
      newPassword?: string
    },
  ) {
    setError('')
    const r = await fetch('/api/superadmin/organizers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, ...patch }),
    })
    const d = await r.json()
    if (!r.ok) setError(d.error ?? 'Mise à jour impossible')
    else {
      setNotice('Compte organisateur mis à jour.')
      await load()
    }
  }

  async function openOrganizer(userId: string) {
    setError('')
    const r = await fetch(`/api/superadmin/organizers?userId=${encodeURIComponent(userId)}`)
    const d = await r.json()
    if (!r.ok) setError(d.error ?? 'Impossible d’ouvrir ce compte')
    else setAccountView(d)
  }

  async function deleteOrganizer(org: OrganizerRow) {
    if (!window.confirm(`Supprimer le compte de ${org.name} et toutes ses invitations ?`)) return
    const r = await fetch('/api/superadmin/organizers', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: org.id }) })
    const d = await r.json()
    if (!r.ok) setError(d.error ?? 'Suppression impossible')
    else { setNotice('Compte organisateur supprimé.'); setAccountView(null); await load() }
  }

  async function setEventName(eventId: string, eventName: string) {
    const r = await fetch('/api/superadmin/organizers', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: accountView.id, eventId, eventName }) })
    const d = await r.json()
    if (!r.ok) setError(d.error ?? 'Impossible d’enregistrer le nom')
    else { setNotice('Nom d’invitation enregistré par l’administrateur.'); await openOrganizer(accountView.id) }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-sm text-rose-800">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-sm text-rose-800">
          {notice}
        </p>
      )}

      {/* Création d'un compte organisateur */}
      <section className="rounded-2xl border border-[#ede6e7] bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f5e8ea] text-[#9d1a27]">
            <UserPlus size={19} />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-[#34272a]">
              Créer un compte organisateur
            </h2>
            <p className="mt-0.5 text-xs text-[#7b6e71]">
              Créez les accès du client après paiement manuel. Par défaut, il peut créer 1
              invitation.
            </p>
          </div>
        </div>

        <form onSubmit={createOrganizer} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-[#5e4348]">
            Nom du client / couple
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${field} mt-1.5`}
              placeholder="Ex. Marie & Paul"
            />
          </label>

          <label className="text-sm font-medium text-[#5e4348]">
            Adresse e-mail
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${field} mt-1.5`}
              placeholder="client@exemple.com"
            />
          </label>

          <label className="text-sm font-medium text-[#5e4348]">
            Mot de passe provisoire (8 car. min.)
            <input
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${field} mt-1.5`}
              placeholder="Ex. Mariage2026!"
            />
            <button type="button" onClick={generatePassword} className="mt-2 rounded-lg border border-[#e8dadd] bg-white px-3 py-2 text-xs font-semibold text-[#9d1a27]">Générer un mot de passe sécurisé</button>
          </label>

          <label className="text-sm font-medium text-[#5e4348]">
            Nombre d’invitations autorisées
            <input
              type="number"
              min={1}
              max={50}
              value={maxEvents}
              onChange={(e) => setMaxEvents(Math.max(1, Number(e.target.value) || 1))}
              className={`${field} mt-1.5`}
            />
          </label>

          <label className="text-sm font-medium text-[#5e4348]">
            Paiement manuel
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className={`${field} mt-1.5`}
            >
              <option value="PAID">Payé (validé manuellement)</option>
              <option value="UNPAID">En attente de paiement</option>
            </select>
          </label>

          <label className="text-sm font-medium text-[#5e4348]">
            Note de paiement (optionnel)
            <input
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              className={`${field} mt-1.5`}
              placeholder="Ex. Cash / Mobile Money le 28/11"
            />
          </label>

          <div className="sm:col-span-2">
            <button disabled={busy} className={button}>
              <UserPlus size={16} />
              {busy ? 'Création…' : 'Créer le compte organisateur'}
            </button>
          </div>
        </form>

        {createdCreds && (
          <div className="mt-5 rounded-2xl border border-[#f1dfe2] bg-[#f7eef0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#4a1018]">
                Identifiants à remettre à {createdCreds.name}
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `Connexion Gather (/admin)\nE-mail : ${createdCreds.email}\nMot de passe : ${createdCreds.password}`,
                  )
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[#9d1a27] shadow-xs"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copié' : 'Copier les accès'}
              </button>
            </div>
            <p className="mt-2 text-xs text-[#5e4348]">
              E-mail : <b>{createdCreds.email}</b> · Mot de passe : <b>{createdCreds.password}</b>
            </p>
          </div>
        )}
      </section>

      {/* Liste des organisateurs & gestion des quotas */}
      <section className="rounded-2xl border border-[#ede6e7] bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f5e8ea] text-[#9d1a27]">
              <Users size={19} />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-[#34272a]">
                Comptes organisateurs & paiements manuels
              </h2>
              <p className="mt-0.5 text-xs text-[#7b6e71]">
                Autorisez une invitation supplémentaire (+1) dès qu’un organisateur règle
                manuellement.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#f7f1f2] px-3 py-1 text-xs font-semibold text-[#9d1a27]">
            {organizers.length} compte(s)
          </span>
        </div>

        {organizers.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#8f8386]">
            Aucun organisateur créé pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#efe5e7] text-xs text-[#8f8386]">
                  <th className="pb-3 font-medium">Organisateur</th>
                  <th className="pb-3 font-medium">Invitations</th>
                  <th className="pb-3 font-medium">Paiement manuel</th>
                  <th className="pb-3 font-medium">Accès</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {organizers.map((org) => (
                  <tr key={org.id} className="border-b border-[#efe5e7]">
                    <td className="py-3.5">
                      <p className="font-medium text-[#34272a]">{org.name}</p>
                      <p className="text-xs text-[#7b6e71]">{org.email}</p>
                      {org.manualPaymentNote && (
                        <p className="mt-0.5 text-[11px] text-[#8f8386]">
                          Note : {org.manualPaymentNote}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5">
                      <span className="mr-2 rounded-full bg-[#f7f1f2] px-2.5 py-1 text-xs font-semibold text-[#9d1a27]">
                        {org._count.ownedEvents} / {org.maxEvents}
                      </span>
                      <input aria-label={`Limite d’invitations de ${org.name}`} type="number" min={1} max={100} defaultValue={org.maxEvents} onBlur={(e) => { const value = Number(e.target.value); if (value > 0 && value !== org.maxEvents) updateOrganizer(org.id, { maxEvents: value }) }} className="w-16 rounded-lg border border-[#e8dadd] px-2 py-1 text-xs" />
                    </td>
                    <td className="py-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateOrganizer(org.id, {
                            manualPaymentStatus:
                              org.manualPaymentStatus === 'PAID' ? 'UNPAID' : 'PAID',
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                          org.manualPaymentStatus === 'PAID'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        <CreditCard size={12} />
                        {org.manualPaymentStatus === 'PAID' ? 'Payé' : 'Non payé'}
                      </button>
                    </td>
                    <td className="py-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateOrganizer(org.id, {
                            accessStatus: org.accessStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                          org.accessStatus === 'ACTIVE'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        <ShieldCheck size={12} />
                        {org.accessStatus === 'ACTIVE' ? 'Actif' : 'Suspendu'}
                      </button>
                    </td>
                    <td className="py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => openOrganizer(org.id)} className="inline-flex items-center gap-1 rounded-xl border border-[#e8dadd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#9d1a27]"><Eye size={13}/> Accéder sans mot de passe</button>
                        <button type="button" onClick={() => { const next = window.prompt(`Nouveau mot de passe pour ${org.name} (8 caractères minimum)`); if (next) void updateOrganizer(org.id, { newPassword: next }) }} className="inline-flex items-center gap-1 rounded-xl border border-[#e8dadd] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#9d1a27]"><KeyRound size={13}/> Changer le mot de passe</button>
                      <button
                        type="button"
                        onClick={() =>
                          updateOrganizer(org.id, {
                            maxEvents: org.maxEvents + 1,
                            manualPaymentStatus: 'PAID',
                            accessStatus: 'ACTIVE',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[#e8dadd] bg-white px-3 py-1.5 text-xs font-semibold text-[#9d1a27] transition hover:bg-[#fbf5f6]"
                      >
                        <Plus size={13} /> +1 invitation
                      </button>
                      <button type="button" onClick={() => deleteOrganizer(org)} className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700"><Trash2 size={13}/> Supprimer</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {accountView && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={`Compte de ${accountView.name}`}>
          <section className="mx-auto my-8 max-w-4xl rounded-2xl bg-white p-5 shadow-xl sm:p-7">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-[#9d1a27]">Vue administrateur · accès sans mot de passe</p><h2 className="mt-1 text-xl font-semibold">{accountView.name}</h2><p className="text-sm text-[#7b6e71]">{accountView.email} · {accountView.accessStatus}</p></div><button type="button" onClick={() => setAccountView(null)} className="rounded-lg border px-3 py-2 text-sm">Fermer</button></div>
            <div className="mt-5 space-y-4">{accountView.ownedEvents.map((ev: any) => { const ps = ev.groups.flatMap((g: any) => g.people); return <article key={ev.id} className="rounded-xl border border-[#ede6e7] p-4"><div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><label className="text-xs font-semibold text-[#665258]">Nom officiel de l’invitation (administrateur)<input defaultValue={ev.name} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== ev.name) setEventName(ev.id, e.target.value) }} className={`${field} mt-1`} /></label><span className="text-xs text-[#7b6e71]">Invitations : {ev.invitations.map((invite: any) => `${invite.name} (${invite.template})`).join(' · ') || 'aucune'} · {ps.length} personnes · {ps.filter((p: any) => p.response?.status === 'accepted').length} confirmées · {ps.filter((p: any) => p.checkIn).length} arrivées</span></div><div className="mt-3 flex flex-wrap gap-2">{ps.map((p: any) => <span key={p.id} className="rounded-full bg-[#f7eef0] px-2.5 py-1 text-xs">{p.name} · {p.response?.status === 'accepted' ? 'Confirmé' : p.response?.status === 'declined' ? 'Décliné' : 'En attente'}</span>)}</div></article> })}{accountView.ownedEvents.length === 0 && <p className="py-8 text-center text-sm text-[#7b6e71]">Cet organisateur n’a pas encore créé d’invitation.</p>}</div>
          </section>
        </div>
      )}
    </div>
  )
}
