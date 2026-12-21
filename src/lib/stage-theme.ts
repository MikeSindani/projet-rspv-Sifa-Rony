export function stageThemeImage(value: unknown): string {
  if (typeof value !== 'string') return ''
  const image = value.trim()
  if (image.length <= 400_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return image
  try {
    const url = new URL(image)
    return url.protocol === 'https:' && image.length <= 2000 ? url.href : ''
  } catch {
    return ''
  }
}
