export function stageLocation(stage?: { kind?: string; venue?: string; address?: string }) {
  const venue = stage?.venue?.trim() || ''
  const address = stage?.address?.trim() || ''
  const landmark = 'Entre le Bâtiment du 30 juin et le Musée National de Lubumbashi'
  const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const knownLandmark = normalize(landmark)
  if (stage?.kind === 'civil' && (normalize(venue) === knownLandmark || normalize(address) === knownLandmark)) {
    const street = 'N° 53, Avenue Lubilanshi, coin Okito'
    if (!venue || normalize(venue) === knownLandmark) return { venue: street, address: address || venue || landmark }
  }
  return { venue, address }
}
