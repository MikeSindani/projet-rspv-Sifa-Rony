import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { ArrowLeft, Camera, CameraOff, Check, CircleAlert, ScanLine, X } from 'lucide-react'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/table'

export const Route = createFileRoute('/scan')({ component: ScanPage })

type ScanResult = {
  ok: boolean
  already?: boolean
  text: string
  name?: string
  group?: string
  number?: string
  table?: string | null
  stage?: string
}

type ScanHistoryItem = {
  id: string
  name: string
  group: string
  number: string
  stageId: string
  stage: string
  scannedAt: string
  table?: string
}

type HistoryEvent = {
  name: string
  program: Array<{ id: string; title: string; date: string; requiresQr?: boolean; usesTables?: boolean }>
  groups: Array<{ label: string; number: string; people: Array<{
    id: string; name: string; seats?: Array<{ stageId: string; label: string }>
    attendances?: Array<{ stageId: string; scannedAt: string }>
  }> }>
}

function ScanResultDialog({ result, onClose }: { result: ScanResult; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeButton.current?.focus()
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onClose()
  }}>
    <section role="dialog" aria-modal="true" aria-labelledby="scan-result-title"
      className="w-full max-w-md rounded-2xl bg-white p-6 text-[#2d2426] shadow-xl">
      <div className="flex items-start justify-between gap-3">
        <span className={`grid h-12 w-12 place-items-center rounded-full ${result.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
          {result.ok ? <Check size={24}/> : <CircleAlert size={24}/>}
        </span>
        <button ref={closeButton} type="button" aria-label="Fermer le résultat" onClick={onClose} className="rounded-lg p-2 hover:bg-[#faf4f5]"><X size={20}/></button>
      </div>
      <h2 id="scan-result-title" className="mt-4 text-xl font-semibold">{result.text}</h2>
      {result.name && <p className="mt-2 text-2xl font-semibold">{result.name}</p>}
      {result.group && <p className="mt-1 text-sm">Groupe · {result.group}</p>}
      {result.number && <p className="mt-1 text-sm">Invitation n° {result.number}</p>}
      {result.stage && <p className="mt-1 text-sm">Cérémonie · {result.stage}</p>}
      {result.name && <p className="mt-4 rounded-xl bg-[#faf4f5] p-3 font-semibold">{result.table ? `Place · ${result.table}` : 'Aucune place attribuée pour cette cérémonie'}</p>}
      <button type="button" onClick={onClose} className="mt-5 w-full rounded-xl bg-[#9d1a27] px-4 py-3 font-semibold text-white">Fermer</button>
    </section>
  </div>
}

function ScanPage() {
  const [value, setValue] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [error, setError] = useState('')
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [stageId, setStageId] = useState('')
  const [stages, setStages] = useState<Array<{ id: string; label: string }>>([])
  const [history, setHistory] = useState<ScanHistoryItem[]>([])
  const [historyError, setHistoryError] = useState('')
  const video = useRef<HTMLVideoElement>(null)

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/events')
      if (!response.ok) throw new Error('Historique indisponible')
      const data: { events: HistoryEvent[] } = await response.json()
      const entries: ScanHistoryItem[] = data.events.flatMap((event) => event.groups.flatMap((group) =>
        group.people.flatMap((person) => (person.attendances ?? []).map((attendance) => {
          const stage = event.program.find((item) => item.id === attendance.stageId)
          return { id: `${person.id}:${attendance.stageId}`, name: person.name, group: group.label, number: group.number,
            stageId: attendance.stageId, stage: stage?.title ?? 'Cérémonie', scannedAt: attendance.scannedAt,
            table: stage?.usesTables ? person.seats?.find((seat) => seat.stageId === attendance.stageId)?.label : undefined }
        }))))
      setHistory(entries.sort((a, b) => Date.parse(b.scannedAt) - Date.parse(a.scannedAt)))
      setHistoryError('')
      const available: Array<{ id: string; label: string }> = data.events.flatMap((event) =>
        event.program.filter((stage) => stage.requiresQr).map((stage) => ({ id: stage.id, label: `${event.name} · ${stage.title} · ${stage.date}` })))
      setStages(available)
      if (available.length === 1) setStageId(available[0].id)
    } catch { setHistoryError('Impossible de charger la liste des scans.') }
  }, [])

  useEffect(() => { void loadHistory() }, [loadHistory])

  const check = useCallback(async (raw: string) => {
    const token = raw.match(/[a-f0-9]{64}/i)?.[0]
    setResult(null)
    if (!token) {
      setResult({ ok: false, text: 'Ce QR ne contient pas de lien d’invitation valide.' })
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, stageId }),
      })
      const data = await response.json()
      if (!response.ok && !data.alreadyCheckedIn) {
        setResult({ ok: false, text: data.error ?? 'Invitation non valide' })
        return
      }
      setResult({
        ok: response.ok,
        already: data.alreadyCheckedIn,
        text: data.alreadyCheckedIn ? 'Déjà sur place' : 'Bienvenue · Entrée confirmée',
        name: data.name,
        group: data.group,
        number: data.number,
        table: data.table,
        stage: data.stage,
      })
      void loadHistory()
    } catch {
      setResult({ ok: false, text: 'Le serveur est momentanément inaccessible. Réessayez.' })
    } finally {
      setBusy(false)
    }
  }, [stageId, loadHistory])

  useEffect(() => {
    if (!camera || !video.current) return
    let active = true
    let stream: MediaStream | undefined
    let frame = 0
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera unavailable')
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })
        if (!active || !video.current) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        video.current.srcObject = stream
        await video.current.play()
        function read() {
          const player = video.current
          if (!active || !player || !context) return
          if (player.readyState >= 2 && player.videoWidth && player.videoHeight) {
            const scale = Math.min(1, 960 / player.videoWidth)
            canvas.width = Math.round(player.videoWidth * scale)
            canvas.height = Math.round(player.videoHeight * scale)
            context.drawImage(player, 0, 0, canvas.width, canvas.height)
            const image = context.getImageData(0, 0, canvas.width, canvas.height)
            const decoded = jsQR(image.data, image.width, image.height)
            if (decoded?.data) {
              setValue(decoded.data)
              setCamera(false)
              void check(decoded.data)
              return
            }
          }
          frame = requestAnimationFrame(read)
        }
        frame = requestAnimationFrame(read)
      } catch {
        if (active) {
          setError('Caméra indisponible. Autorisez son accès ou collez le lien de l’invitation.')
          setCamera(false)
        }
      }
    }
    void start()
    return () => {
      active = false
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [camera, check])

  return (
    <main className="min-h-screen bg-[#f8f5f5] px-4 py-8 text-[#2d2426] sm:px-8">
      <div className="mx-auto max-w-3xl">
        <a href="/admin" className="inline-flex items-center gap-2 rounded-xl border border-[#eadfe1] bg-white px-4 py-2 text-sm font-medium text-[#9d1a27]"><ArrowLeft size={16}/> Retour au tableau de bord</a>
        <header className="mb-6 mt-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9d1a27]">Accueil des invités</p>
          <h1 className="mt-2 text-3xl font-semibold">Scanner une invitation</h1>
        </header>
        <section className="rounded-2xl border border-[#eadfe1] bg-white p-5 sm:p-7">
          <label className="mb-4 block text-sm font-medium">Cérémonie à enregistrer
            <select value={stageId} disabled={camera || busy} onChange={(event) => { setStageId(event.target.value); setResult(null) }} className="mt-2 w-full rounded-xl border border-[#eadfe1] bg-white p-3">
              <option value="">Choisissez une cérémonie</option>
              {stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}
            </select>
          </label>
          <div className="grid min-h-56 place-items-center overflow-hidden rounded-xl bg-[#f7f1f2]">
            {camera ? <video ref={video} playsInline muted className="w-full"/> : <div className="p-6 text-center text-[#7b4650]"><ScanLine size={36} className="mx-auto"/><p className="mt-3 text-sm">Placez le QR au centre de la caméra</p></div>}
          </div>
          <button disabled={busy || !stageId} onClick={() => { setError(''); setResult(null); setCamera(!camera) }} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#9d1a27] px-4 py-3 font-semibold text-white disabled:opacity-50">
            {camera ? <><CameraOff size={18}/> Arrêter la caméra</> : <><Camera size={18}/> Démarrer le scanner</>}
          </button>
          <label className="mt-6 block text-sm font-medium">Ou collez le lien personnel
            <textarea value={value} onChange={(event) => setValue(event.target.value)} rows={2} className="mt-2 w-full rounded-xl border border-[#eadfe1] p-3" placeholder="Lien d’invitation"/>
          </label>
          <button disabled={busy || camera || !stageId} onClick={() => void check(value)} className="mt-3 w-full rounded-xl border border-[#eadfe1] px-4 py-3 font-semibold text-[#9d1a27] disabled:opacity-50">
            {busy ? 'Vérification…' : 'Vérifier et confirmer l’entrée'}
          </button>
          {error && <p role="alert" className="mt-4 flex gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><CircleAlert size={18}/>{error}</p>}
        </section>
        <section className="mt-5 rounded-2xl border border-[#eadfe1] bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold">Personnes scannées</h2>
              <p className="text-xs text-[#77666b]">{stageId ? 'Cérémonie sélectionnée' : 'Toutes les cérémonies'} · {history.filter((item) => !stageId || item.stageId === stageId).length} entrée(s)</p></div>
            <button type="button" onClick={() => void loadHistory()} className="rounded-lg border border-[#eadfe1] px-3 py-2 text-sm font-semibold text-[#9d1a27]">Actualiser</button>
          </div>
          {historyError && <p role="alert" className="text-sm text-rose-700">{historyError}</p>}
          {history.some((item) => !stageId || item.stageId === stageId) ? <Table>
            <TableHeader><TableRow><TableHead>Personne</TableHead><TableHead>Cérémonie</TableHead><TableHead>Place</TableHead><TableHead>Heure du scan</TableHead></TableRow></TableHeader>
            <TableBody>{history.filter((item) => !stageId || item.stageId === stageId).map((item) => <TableRow key={item.id}>
              <TableCell><b>{item.name}</b><span className="block text-xs text-[#77666b]">{item.group} · {item.number}</span></TableCell>
              <TableCell>{item.stage}</TableCell><TableCell>{item.table || '—'}</TableCell>
              <TableCell><time dateTime={item.scannedAt}>{new Date(item.scannedAt).toLocaleString('fr-FR')}</time></TableCell>
            </TableRow>)}</TableBody>
          </Table> : <p className="py-6 text-center text-sm text-[#77666b]">Aucun scan enregistré pour cette sélection.</p>}
        </section>
        {result && <ScanResultDialog result={result} onClose={() => setResult(null)} />}
      </div>
    </main>
  )
}
