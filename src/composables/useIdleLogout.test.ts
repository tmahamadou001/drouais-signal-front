import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'

const { signOut, auth } = vi.hoisted(() => {
  const signOut = vi.fn()
  return { signOut, auth: { isAuthenticated: true, signOut } }
})
vi.mock('@/stores/auth', () => ({ useAuthStore: () => auth }))

import { useIdleLogout } from './useIdleLogout'
import { IDLE_LIMIT_MS, touch } from '@/lib/idleSession'

const Host = defineComponent({ setup: () => useIdleLogout(), template: '<div />' })

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  sessionStorage.clear()
})
afterEach(() => vi.useRealTimers())

describe('idle logout', () => {
  it('signs out after 30 minutes without a gesture', () => {
    const wrapper = mount(Host)
    vi.advanceTimersByTime(IDLE_LIMIT_MS - 60_000)
    expect(signOut).not.toHaveBeenCalled()

    vi.advanceTimersByTime(90_000)
    expect(signOut).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('keeps an active user signed in', () => {
    const wrapper = mount(Host)
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(IDLE_LIMIT_MS / 2)
      window.dispatchEvent(new Event('keydown'))
    }
    expect(signOut).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('signs out a tab reopened after a long absence', () => {
    touch(sessionStorage, Date.now() - IDLE_LIMIT_MS - 1)
    const wrapper = mount(Host)
    expect(signOut).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
