import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const { api, replace, completeSecondFactor, signOut, query } = vi.hoisted(() => ({
  api: { mfaStatus: vi.fn(), mfaEnroll: vi.fn(), mfaVerify: vi.fn(), mfaRemove: vi.fn() },
  replace: vi.fn(),
  completeSecondFactor: vi.fn(),
  signOut: vi.fn(),
  query: { value: {} as Record<string, string> },
}))

vi.mock('@/lib/authApi', () => ({
  authApi: api,
  AuthApiError: class extends Error {
    code = 'invalid_code'
  },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ accessToken: 'jeton', completeSecondFactor, signOut }),
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({ replace }),
  useRoute: () => ({ query: query.value }),
}))
vi.mock('@/components/auth/AuthShell.vue', () => ({ default: { template: '<div><slot /></div>' } }))

import SecondFactorView from './SecondFactorView.vue'
import { AuthApiError } from '@/lib/authApi'

const PHONE = { id: 'f1', name: 'Téléphone' }
const TABLET = { id: 'f2', name: 'Tablette' }
const SESSION = { access_token: 'aal2', refresh_token: 'r' }

async function view(status: { required?: boolean; verified: boolean; factors: typeof PHONE[] }) {
  api.mfaStatus.mockResolvedValue({ required: false, ...status })
  const wrapper = mount(SecondFactorView, { global: { stubs: { AppIcon: true, RouterLink: true } } })
  await flushPromises()
  return wrapper
}

async function enterCode(wrapper: Awaited<ReturnType<typeof view>>, code: string) {
  await wrapper.find('#mfa-code').setValue(code)
  await wrapper.find('#mfa-code').element.closest('form')!.dispatchEvent(new Event('submit'))
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
  query.value = {}
  api.mfaVerify.mockResolvedValue({ session: SESSION })
})

describe('SecondFactorView', () => {
  it('asks for the code, then goes where the visitor was heading', async () => {
    query.value = { redirect: '/admin/audit' }
    const wrapper = await view({ verified: false, factors: [PHONE] })

    await enterCode(wrapper, '123 456')

    expect(api.mfaVerify).toHaveBeenCalledWith('jeton', 'f1', '123456')
    expect(completeSecondFactor).toHaveBeenCalledWith(SESSION)
    expect(replace).toHaveBeenCalledWith('/admin/audit')
  })

  it('never follows a redirect that leaves the back-office', async () => {
    query.value = { redirect: 'https://example.org' }
    const wrapper = await view({ verified: false, factors: [PHONE] })

    await enterCode(wrapper, '123456')

    expect(replace).toHaveBeenCalledWith('/admin')
  })

  it('says so when the code is wrong, and opens nothing', async () => {
    api.mfaVerify.mockRejectedValue(new (AuthApiError as any)('Code incorrect.'))
    const wrapper = await view({ verified: false, factors: [PHONE] })

    await enterCode(wrapper, '000000')

    expect(wrapper.text()).toContain('Code incorrect.')
    expect(completeSecondFactor).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('does not send an incomplete code', async () => {
    const wrapper = await view({ verified: false, factors: [PHONE] })

    await enterCode(wrapper, '123')

    expect(api.mfaVerify).not.toHaveBeenCalled()
  })

  it('enrols a first device: name, QR code shown as an image, then a code', async () => {
    api.mfaEnroll.mockResolvedValue({ factorId: 'new', qrCode: '<svg onload="x()"></svg>', secret: 'ABCDEF' })
    const wrapper = await view({ verified: false, factors: [] })

    await wrapper.find('#device-name').setValue('  Mon téléphone ')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.mfaEnroll).toHaveBeenCalledWith('jeton', 'Mon téléphone')
    // The SVG only ever reaches the page inside an image: it cannot run anything.
    expect(wrapper.find('img').attributes('src')).toMatch(/^data:image\/svg\+xml/)
    expect(wrapper.find('svg[onload]').exists()).toBe(false)
    expect(wrapper.text()).toContain('ABCDEF')

    api.mfaStatus.mockResolvedValue({ required: false, verified: true, factors: [PHONE] })
    await enterCode(wrapper, '123456')

    expect(completeSecondFactor).toHaveBeenCalledWith(SESSION)
    // Staying on the page: this is when a second device gets suggested.
    expect(replace).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('second appareil')
  })

  it('removes a device only after a confirmation', async () => {
    const wrapper = await view({ verified: true, factors: [PHONE, TABLET] })

    await wrapper.find('[data-testid="remove-device"]').trigger('click')
    expect(api.mfaRemove).not.toHaveBeenCalled()

    await wrapper.find('[data-testid="confirm-remove"]').trigger('click')
    await flushPromises()

    expect(api.mfaRemove).toHaveBeenCalledWith('jeton', 'f1')
  })

  it('offers no way to remove the last device once the code is mandatory', async () => {
    const wrapper = await view({ required: true, verified: true, factors: [PHONE] })

    expect(wrapper.find('[data-testid="remove-device"]').exists()).toBe(false)
  })
})
