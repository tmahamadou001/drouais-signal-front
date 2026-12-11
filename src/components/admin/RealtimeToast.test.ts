import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RealtimeToast from './RealtimeToast.vue'

const notifs = (n: number) => Array.from({ length: n }, (_, i) => ({
  id: `n${i}`, type: 'status_change' as const, message: 'Statut mis à jour', reportId: `r${i}`, reportTitle: `T${i}`, timestamp: new Date(), read: false,
}))
const toast = (n: number) => mount(RealtimeToast, { props: { notifications: notifs(n) }, global: { stubs: { AppIcon: true } } })

describe('RealtimeToast', () => {
  it('shows a few as they are', () => {
    const w = toast(3)
    expect(w.findAll('button')).toHaveLength(3)
    expect(w.find('[data-testid="toast-more"]').exists()).toBe(false)
  })

  it('never covers the screen: the latest three, and a count', () => {
    const w = toast(20)
    expect(w.findAll('button')).toHaveLength(3)
    expect(w.text()).toContain('T0')
    expect(w.find('[data-testid="toast-more"]').text()).toBe('+ 17 autres')
  })
})
