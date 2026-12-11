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
  fetchMock.mockReset()
  sessionStorage.clear()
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

describe('SetPasswordView, page refresh', () => {
  const open = async (url: string) => {
    window.history.replaceState(null, '', url)
    const wrapper = mount(SetPasswordView, { global: { stubs: { AppIcon: true, RouterLink: true } } })
    await flushPromises()
    return wrapper
  }
  const submit = async (wrapper: Awaited<ReturnType<typeof open>>) => {
    for (const input of wrapper.findAll('input')) await input.setValue('un-mot-de-passe-long')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  it('keeps the form after a refresh, without exchanging the link again', async () => {
    fetchMock.mockResolvedValueOnce(reply(true, { access_token: 'session' }))
    ;(await open('/set-password?token=abc&type=invite')).unmount()

    const refreshed = await open('/set-password')
    expect(refreshed.find('form').exists()).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fetchMock.mockResolvedValueOnce(reply(true, {}))
    await submit(refreshed)
    expect(fetchMock.mock.calls[1]![1].headers.Authorization).toBe('Bearer session')
  })

  it.each([
    ['the password is set', reply(true, {})],
    ['the server says the link is too old', reply(false, { error: 'link_required', message: 'x' })],
  ])('forgets the session once %s', async (_label, answer) => {
    const wrapper = await open('/set-password#access_token=t&type=invite')
    fetchMock.mockResolvedValueOnce(answer)
    await submit(wrapper)
    wrapper.unmount()

    expect((await open('/set-password')).find('form').exists()).toBe(false)
  })

  it('shows the invalid link message when there is nothing to resume', async () => {
    expect((await open('/set-password')).text()).toContain('Lien invalide ou expiré')
  })
})
