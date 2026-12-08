import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'

const auth = vi.hoisted(() => ({ isSuperAdmin: false }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => auth }))
vi.mock('@/stores/tenant', () => ({ useTenantStore: () => ({ name: 'Ville de Dreux', config: { city_name: 'Dreux' } }) }))

import InterventionBanner from './InterventionBanner.vue'

const banner = () => mount(InterventionBanner, { global: { stubs: { AppIcon: true } } })

describe('InterventionBanner', () => {
  it('names the commune to a super admin, with no way to dismiss it', () => {
    auth.isSuperAdmin = true
    const wrapper = banner()

    expect(wrapper.text()).toContain('Vous intervenez à Dreux en tant que super administrateur')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('says nothing to the commune’s own team', () => {
    auth.isSuperAdmin = false
    expect(banner().find('[role="status"]').exists()).toBe(false)
  })
})
