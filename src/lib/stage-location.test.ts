import { expect, test } from 'bun:test'
import { stageLocation } from './stage-location'

test('complète le lieu civil lorsque seul le point de repère est renseigné', () => {
  const landmark = 'Entre le Bâtiment du 30 juin et le Musée National de Lubumbashi'
  expect(stageLocation({ kind: 'civil', venue: landmark })).toEqual({
    venue: 'N° 53, Avenue Lubilanshi, coin Okito',
    address: landmark,
  })
})

test('conserve les adresses renseignées', () => {
  expect(stageLocation({ kind: 'civil', venue: 'Commune', address: 'Rue principale' }))
    .toEqual({ venue: 'Commune', address: 'Rue principale' })
})
