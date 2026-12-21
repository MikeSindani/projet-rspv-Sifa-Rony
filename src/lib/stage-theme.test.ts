import { expect, test } from 'bun:test'
import { stageThemeImage } from './stage-theme'

test('accepte une photo de thème ou une URL HTTPS facultative', () => {
  expect(stageThemeImage('')).toBe('')
  expect(stageThemeImage('data:image/png;base64,YWJj')).toBe('data:image/png;base64,YWJj')
  expect(stageThemeImage('https://example.com/theme.jpg')).toBe('https://example.com/theme.jpg')
  expect(stageThemeImage('not-a-photo')).toBe('')
})
