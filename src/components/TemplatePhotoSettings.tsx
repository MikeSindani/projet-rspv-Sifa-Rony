import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react'

export function isPhotoSetting(key: string) {
  return /^(coverImage|galleryImage)(Url|Alt)$/.test(key) || /^extraImage(Url|Alt)\d+$/.test(key)
}

async function photoFromFile(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choisissez une image JPG, PNG ou WebP.')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1280 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Impossible de préparer cette photo.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.82, 0.68, 0.52, 0.38]) {
      const result = canvas.toDataURL('image/jpeg', quality)
      if (result.length <= 400_000) return result
    }
    throw new Error('Cette photo reste trop volumineuse. Choisissez une image plus petite.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function PhotoSlot({ title, value, onChange, onRemove }: {
  title: string
  value: string
  onChange: (value: string) => void
  onRemove?: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(value.startsWith('data:') ? '' : value)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setUrl(value.startsWith('data:') ? '' : value)
  }, [value])

  async function loadFile(file?: File) {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      onChange(await photoFromFile(file))
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Impossible de lire cette photo.')
    } finally {
      setBusy(false)
    }
  }

  function applyUrl() {
    const candidate = url.trim()
    try {
      const parsed = new URL(candidate)
      if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error()
      onChange(candidate)
      setError('')
    } catch {
      setError('Saisissez une URL HTTP ou HTTPS valide.')
    }
  }

  return <article className="space-y-3 rounded-2xl border border-[#eadfe1] bg-white p-4">
    <div className="flex items-center justify-between gap-2">
      <h4 className="font-semibold text-[#34272a]">{title}</h4>
      {onRemove && <button type="button" onClick={onRemove} className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700"><Trash2 size={14}/> Retirer</button>}
    </div>
    <div
      onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => { event.preventDefault(); setDragging(false); void loadFile(event.dataTransfer.files[0]) }}
      className={`rounded-xl border-2 border-dashed p-3 text-center ${dragging ? 'border-[#9d1a27] bg-[#f8e9ec]' : 'border-[#e5d5d8] bg-[#fcf8f8]'}`}
    >
      {value && <img src={value} alt={title} className="mx-auto mb-3 h-40 w-full rounded-lg object-contain"/>}
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(event) => { void loadFile(event.target.files?.[0]); event.target.value = '' }} />
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}
        className="inline-flex items-center gap-2 rounded-lg bg-[#9d1a27] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
        <Upload size={16}/>{busy ? 'Chargement…' : 'Choisir sur l’ordinateur'}
      </button>
      <p className="mt-2 text-xs text-[#7b6e71]">Ou glissez une photo ici · JPG, PNG, WebP</p>
    </div>
    <div className="flex gap-2">
      <input type="text" inputMode="url" aria-label={`URL de ${title}`} value={url} onChange={(event) => setUrl(event.target.value)}
        placeholder="https://exemple.com/photo.jpg" className="min-w-0 flex-1 rounded-lg border border-[#eadfe1] px-3 py-2 text-sm"/>
      <button type="button" onClick={applyUrl} className="inline-flex items-center gap-1 rounded-lg border border-[#eadfe1] px-3 text-sm font-semibold text-[#9d1a27]"><Link2 size={15}/> Appliquer</button>
    </div>
    {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
  </article>
}

export function TemplatePhotoSettings({ settings, onChange }: {
  settings: Record<string, string>
  onChange: (key: string, value: string) => void
}) {
  const [extraCount, setExtraCount] = useState(() => Math.max(2, ...Object.keys(settings)
    .map((key) => Number(key.match(/^extraImageUrl(\d+)$/)?.[1] ?? 0))))
  const slots = [
    { key: 'coverImageUrl', title: 'Photo de couverture' },
    { key: 'galleryImageUrl', title: 'Photo principale de la galerie' },
    ...Array.from({ length: extraCount }, (_, index) => ({ key: `extraImageUrl${index + 1}`, title: `Photo supplémentaire ${index + 1}` })),
  ]
  return <section className="space-y-4 rounded-2xl border border-[#eadfe1] bg-[#fcf8f8] p-4">
    <div>
      <h3 className="flex items-center gap-2 font-semibold text-[#34272a]"><ImagePlus size={19}/> Configuration des photos</h3>
      <p className="mt-1 text-sm text-[#7b6e71]">Les photos choisies apparaissent immédiatement dans l’aperçu du template.</p>
    </div>
    <div className="grid gap-3 lg:grid-cols-2">
      {slots.map(({ key, title }) => <PhotoSlot key={key} title={title} value={settings[key] ?? ''}
        onChange={(value) => onChange(key, value)} onRemove={settings[key] ? () => onChange(key, '') : undefined}/>)}
    </div>
    {extraCount < 6 && <button type="button" onClick={() => setExtraCount((count) => Math.min(6, count + 1))}
      className="inline-flex items-center gap-2 rounded-xl border border-[#e2cdd1] bg-white px-4 py-2 text-sm font-semibold text-[#9d1a27]">
      <ImagePlus size={16}/> Ajouter une photo
    </button>}
  </section>
}
