import { describe, it, expect } from 'vitest'
import { communeUrl, platformUrl } from './platform'

const prod = (hostname: string) => ({ protocol: 'https:', hostname, port: '' })
const local = (hostname: string) => ({ protocol: 'http:', hostname, port: '5173' })

describe('links between a commune and the platform', () => {
  it('goes from a commune to a platform screen', () => {
    expect(platformUrl('/audit', prod('dreux.onsignale.fr'))).toBe('https://vigie.onsignale.fr/audit')
    expect(platformUrl('/audit', local('localhost'))).toBe('http://vigie.localhost:5173/audit')
  })

  it('goes from the platform to a commune, with no token in the address', () => {
    expect(communeUrl('la-loupe', prod('vigie.onsignale.fr'))).toBe('https://la-loupe.onsignale.fr/admin')
    expect(communeUrl('la-loupe', local('vigie.localhost'))).toBe('http://localhost:5173/admin')
  })
})
