import { describe, expect, test } from 'bun:test'
import { eventDateIso, eventPrimaryStage, formatEventDay, validEventDate } from './event-date'

describe('date principale du faire-part', () => {
  const stages = [
    { kind: 'civil', date: '2026-12-24', venue: 'Commune' },
    { kind: 'religious', date: '2026-12-26', venue: 'Paroisse' },
  ]

  test('utilise la date choisie et le lieu correspondant', () => {
    const settings = { eventDateIso: '2026-12-24', eventDate: 'Samedi 26 décembre 2026' }
    expect(eventDateIso(settings, stages)).toBe('2026-12-24')
    expect(formatEventDay(eventDateIso(settings, stages))).toBe('jeudi 24 décembre 2026')
    expect(eventPrimaryStage(settings, stages)?.venue).toBe('Commune')
  })

  test('utilise le programme si aucune date valide n’est choisie', () => {
    expect(eventDateIso({}, stages)).toBe('2026-12-26')
    expect(validEventDate('2026-02-30')).toBe('')
  })
})
