export function validEventDate(value?: string): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return ''
  const date = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : ''
}

export function eventDateIso(settings: Record<string, string>, stages: Array<{ kind?: string; date: string }>): string {
  const primary = stages.find((stage) => stage.kind === 'religious') ?? stages[0]
  return validEventDate(settings.eventDateIso) || validEventDate(primary?.date)
}

export function eventPrimaryStage<T extends { kind?: string; date: string }>(settings: Record<string, string>, stages: T[]): T | undefined {
  const date = validEventDate(settings.eventDateIso)
  const matching = date ? stages.filter((stage) => stage.date === date) : []
  return matching.find((stage) => stage.kind === 'religious') ?? matching[0]
    ?? stages.find((stage) => stage.kind === 'religious') ?? stages[0]
}

export function formatEventDay(value: string): string {
  if (!validEventDate(value)) return ''
  return new Date(`${value}T12:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  })
}
