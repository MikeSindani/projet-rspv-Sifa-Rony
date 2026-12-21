export function googleMapsUrl(value?: string): string {
  if (!value?.trim()) return ''
  try {
    const url = new URL(value.trim())
    const host = url.hostname.toLowerCase()
    const googleHost = /^(www\.|maps\.)?google\.[a-z.]+$/.test(host)
    const shortLink = host === 'maps.app.goo.gl' || (host === 'goo.gl' && url.pathname.startsWith('/maps'))
    if (url.protocol !== 'https:' || url.username || url.password) return ''
    return shortLink || (googleHost && (url.pathname.startsWith('/maps') || host.startsWith('maps.google.')))
      ? url.href.slice(0, 2000) : ''
  } catch {
    return ''
  }
}

export function mapsSearchUrl(venue?: string, address?: string, city?: string) {
  const query = [venue, address, city].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
