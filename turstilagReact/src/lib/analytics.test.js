import { expect, it } from 'vitest'
import { analyticsOn, cleanEvent } from './analytics'

it('is off without a key', () => {
  expect(analyticsOn).toBe(false)
})

it('sends only what is allowed, and the tab instead of the whole address', () => {
  const sent = cleanEvent({
    uuid: 'u', event: 'turrute åpnet', timestamp: 't', $set: { email: 'x' },
    properties: {
      token: 'k', fane: 'ruter', rute_id: '7', rute: 'Edlandsfjellet', $device_type: 'Mobile', $screen_width: 390, $referrer: 'https://facebook.com/groups/1',
      $current_url: 'https://kart.example/?modus=ruter&rute=7&fbclid=abc',
    },
  })
  expect(sent).toEqual({
    uuid: 'u', event: 'turrute åpnet', timestamp: 't',
    properties: { token: 'k', fane: 'ruter', rute_id: '7', rute: 'Edlandsfjellet', $device_type: 'Mobile', $current_url: 'https://kart.example/?modus=ruter' },
  })
  expect(cleanEvent(null)).toBeNull()
})
