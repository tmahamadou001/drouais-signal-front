import { describe, it, expect, vi, afterEach } from 'vitest'
import { movedRoutes } from './moved'
import { routes } from './routes'
import { resolveAccess } from './guards'

afterEach(() => vi.unstubAllGlobals())

describe('screens moved to the platform', () => {
  it('sends every old address to its new home', () => {
    const assign = vi.fn()
    vi.stubGlobal('window', { location: { protocol: 'https:', hostname: 'dreux.onsignale.fr', port: '', assign } })

    for (const route of movedRoutes) (route.beforeEnter as () => boolean)()

    expect(assign.mock.calls.flat()).toEqual([
      'https://vigie.onsignale.fr/prospects',
      'https://vigie.onsignale.fr/moderation',
      'https://vigie.onsignale.fr/collectivites',
      'https://vigie.onsignale.fr/audit',
    ])
  })

  it('keeps a commune admin from following them', () => {
    const admin = { isAuthenticated: true, isAdmin: true, isSuperAdmin: false, role: 'admin' }
    for (const route of movedRoutes) {
      expect(resolveAccess({ meta: route.meta!, fullPath: '/admin/audit' }, admin)).toEqual({ name: 'AdminReports' })
    }
  })

  it('leaves no platform screen inside a commune', () => {
    const children = routes.find((route) => route.path === '/admin')!.children!
    expect(children.map((route) => String(route.name))).not.toEqual(expect.arrayContaining(['AdminAudit']))
    for (const route of movedRoutes) expect(children).toContain(route)
  })
})
