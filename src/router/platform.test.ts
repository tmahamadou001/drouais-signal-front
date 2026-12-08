import { describe, it, expect, afterEach, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { platformRoutes } from './platformRoutes'
import { resolvePlatformAccess } from './platformGuards'
import type { AccessState } from './guards'
import { isPlatformHost, safeRedirect } from '@/lib/platform'

const ANONYMOUS: AccessState = { isAuthenticated: false, isAdmin: false, isSuperAdmin: false, role: null }
const ADMIN: AccessState = { isAuthenticated: true, isAdmin: true, isSuperAdmin: false, role: 'admin' }
const ROOT: AccessState = { isAuthenticated: true, isAdmin: true, isSuperAdmin: true, role: 'super_admin' }

async function visit(path: string, state: AccessState) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: platformRoutes.map(function stub(route: any): any {
      return {
        ...route,
        ...(route.component ? { component: { template: '<div />' } } : {}),
        ...(route.children ? { children: route.children.map(stub) } : {}),
      }
    }),
  })
  router.beforeEach((to) => resolvePlatformAccess(to, state))
  await router.push(path)
  return router.currentRoute.value
}

describe('platform space routing', () => {
  const screens = ['/collectivites', '/prospects', '/moderation', '/audit']

  it('opens its four screens to a super admin', async () => {
    for (const path of screens) expect((await visit(path, ROOT)).path).toBe(path)
  })

  it('refuses everyone else on every screen, without looping', async () => {
    for (const path of screens) {
      expect((await visit(path, ANONYMOUS)).name).toBe('auth')
      const refused = await visit(path, ADMIN)
      expect(refused.name).toBe('auth')
      expect(refused.query.denied).toBe('1')
    }
  })

  it('asks for the code first when it is missing', async () => {
    const route = await visit('/audit', { ...ROOT, mfaRequired: true })
    expect(route.name).toBe('second-factor')
    expect(route.query.redirect).toBe('/audit')
  })

  it('offers no password reset', async () => {
    for (const path of ['/auth/forgot-password', '/set-password']) {
      expect((await visit(path, ANONYMOUS)).name).toBe('auth')
    }
  })

  it('has no commune screen at all', async () => {
    expect((await visit('/admin/signalements', ROOT)).path).toBe('/collectivites')
    expect((await visit('/signalement/abc', ROOT)).path).toBe('/collectivites')
  })
})

describe('platform host and redirects', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('recognises only the vigie host', () => {
    expect(isPlatformHost('vigie.onsignale.fr')).toBe(true)
    expect(isPlatformHost('vigie.localhost')).toBe(true)
    expect(isPlatformHost('dreux.onsignale.fr')).toBe(false)
    expect(isPlatformHost('vigie.fr')).toBe(false)
    expect(isPlatformHost('localhost')).toBe(false)
  })

  it('follows only a redirect that stays on the platform', () => {
    vi.stubGlobal('window', { location: { hostname: 'vigie.onsignale.fr' } })
    expect(safeRedirect('/audit')).toBe('/audit')
    for (const value of ['https://example.org', '//example.org', '/audit.example.org', '/admin', undefined]) {
      expect(safeRedirect(value)).toBe('/collectivites')
    }
  })
})
