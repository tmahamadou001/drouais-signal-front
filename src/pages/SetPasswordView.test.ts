import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

vi.mock('@/stores/tenant', () => ({ useTenantStore: () => ({ slug: 'dreux' }) }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ signOut: vi.fn() }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/components/auth/SecondFactorChallenge.vue', () => ({
  default: {
    name: 'SecondFactorChallenge',
    props: ['accessToken'],
    emits: ['verified'],
    template: '<div data-testid="challenge" />',
  },
}))

import SetPasswordView from './SetPasswordView.vue'

const fetchMock = vi.fn()
const reply = (ok: boolean, body: object) => ({ ok, json: async () => body })

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  window.history.replaceState(null, '', '/set-password#access_token=premier&type=recovery')
})
afterEach(() => vi.unstubAllGlobals())

describe('SetPasswordView, super admin account', () => {
  it('asks for the code, then sets the password with the upgraded session', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(false, { error: 'mfa_required' }))
      .mockResolvedValueOnce(reply(true, {}))
    const wrapper = mount(SetPasswordView, { global: { stubs: { AppIcon: true, RouterLink: true } } })
    await flushPromises()

    for (const input of wrapper.findAll('input')) await input.setValue('un-mot-de-passe-long')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[data-testid="challenge"]').exists()).toBe(true)

    wrapper.findComponent({ name: 'SecondFactorChallenge' }).vm.$emit('verified', { access_token: 'aal2' })
    await flushPromises()

    expect(fetchMock.mock.calls[1]![1].headers.Authorization).toBe('Bearer aal2')
    expect(wrapper.text()).toContain('Mot de passe créé')
  })
})
