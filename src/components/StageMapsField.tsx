import { ExternalLink, MapPin } from 'lucide-react'
import { googleMapsUrl, mapsSearchUrl } from '../lib/maps-location'

export function StageMapsField({ value, venue, address, city, onChange }: {
  value?: string
  venue: string
  address: string
  city?: string
  onChange: (value: string) => void
}) {
  const valid = googleMapsUrl(value)
  const search = mapsSearchUrl(venue, address, city)
  return (
    <div className="space-y-2 rounded-xl border border-[#e8dadd] bg-white p-3 sm:col-span-2">
      <label className="block text-xs font-semibold text-[#5e4348]">
        Lien Google Maps du lieu
        <input type="url" value={value ?? ''} onChange={(event) => onChange(event.target.value)}
          placeholder="Collez le lien de partage Google Maps"
          className="mt-1.5 w-full rounded-lg border border-[#e8dadd] bg-white px-3 py-2 text-sm font-normal" />
      </label>
      <div className="flex flex-wrap gap-2">
        <a href={valid || search} target="_blank" rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-[#e8dadd] px-3 py-2 text-xs font-semibold text-[#9d1a27]">
          <MapPin size={14}/> {valid ? 'Voir le lieu sur Maps' : 'Chercher le lieu sur Maps'} <ExternalLink size={13}/>
        </a>
        {value && <button type="button" onClick={() => onChange('')} className="text-xs text-[#7b6e71]">Retirer le lien</button>}
      </div>
      <p className="text-xs text-[#7b6e71]">Sur Maps, sélectionnez le lieu, cliquez sur « Partager », copiez le lien et collez-le ici.</p>
      {value && !valid && <p role="alert" className="text-xs text-rose-700">Utilisez un lien HTTPS de Google Maps.</p>}
    </div>
  )
}
