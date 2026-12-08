import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

/**
 * Un agent ne règle rien de la commune : la section « Collectivité » ne doit pas lui montrer un titre
 * au-dessus de rien. Un administrateur, lui, y trouve ses écrans.
 */
const auth = vi.hoisted(() => ({ isAdmin: false, isSuperAdmin: false, user: { email: 'agent@exemple.fr' } }))

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/admin/signalements' }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => auth }))
vi.mock('@/stores/tenant', () => ({ useTenantStore: () => ({ name: 'Dreux', config: { city_name: 'Dreux' }, features: { heatmap: true, weeklyReport: true } }) }))

import AdminSidebar from './AdminSidebar.vue'

const sidebar = () => mount(AdminSidebar, { global: { stubs: { AppIcon: true, BrandWordmark: true, RouterLink: { props: ['to'], template: '<a><slot /></a>' } } } })

describe('AdminSidebar — Collectivité', () => {
  it('is hidden, title included, when the role has nothing to set', () => {
    auth.isAdmin = false
    auth.isSuperAdmin = false
    expect(sidebar().find('[data-testid="collectivity-title"]').exists()).toBe(false)
  })

  it('is there for an administrator', () => {
    auth.isAdmin = true
    const wrapper = sidebar()
    expect(wrapper.find('[data-testid="collectivity-title"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Équipe')
  })
})

describe('AdminSidebar — le pied reste atteignable', () => {
  it('scrolls the list alone, and keeps the sign-out button outside of it', () => {
    auth.isAdmin = true
    auth.isSuperAdmin = true
    const wrapper = sidebar()
    const nav = wrapper.find('[data-testid="sidebar-nav"]')

    expect(nav.classes()).toContain('overflow-y-auto')
    expect(nav.classes()).toContain('min-h-0')
    // « Se déconnecter » n'est pas dans la liste qui défile : un écran bas ne le fait plus sortir du cadre.
    expect(nav.find('[title="Se déconnecter"]').exists()).toBe(false)
    expect(wrapper.find('[title="Se déconnecter"]').exists()).toBe(true)
  })
})

describe('AdminSidebar — platform screens', () => {
  it('no longer lists them, even for a super admin', () => {
    auth.isAdmin = true
    auth.isSuperAdmin = true
    const text = sidebar().text()

    for (const label of ['Prospects', 'Modération', 'Plateforme', 'Logs d’audit']) expect(text).not.toContain(label)
    expect(text).toContain('Double authentification')
  })
})
