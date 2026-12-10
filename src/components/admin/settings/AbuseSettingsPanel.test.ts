import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const { load, saveLimit, removeBlock } = vi.hoisted(() => ({ load: vi.fn(), saveLimit: vi.fn(), removeBlock: vi.fn() }))
vi.mock('@/composables/useAbuse', async () => {
  const { ref } = await import('vue')
  return { useAbuse: () => ({ saving: ref(false), load, saveLimit, removeBlock }) }
})

import AbuseSettingsPanel from './AbuseSettingsPanel.vue'

const BLOCK = { id: 'b1', reason: 'Spam', createdAt: '2026-12-10T10:00:00Z', blockedBy: 'Julie Martin', report: { id: 'r1', reference: 'DRE-2026-00012', title: 'Faux trou' } }
async function mountIt() {
  const wrapper = mount(AbuseSettingsPanel, { global: { stubs: { AppIcon: true } } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  load.mockResolvedValue({ dailyLimit: 5, blocked: [BLOCK] })
  saveLimit.mockResolvedValue(true)
  removeBlock.mockResolvedValue(true)
})

describe('AbuseSettingsPanel', () => {
  it('shows the limit in force and who was blocked, by whom and why', async () => {
    const wrapper = await mountIt()
    expect((wrapper.find('[data-testid="daily-limit"]').element as HTMLInputElement).value).toBe('5')
    expect(wrapper.find('[data-testid="blocked-author"]').text()).toMatch(/DRE-2026-00012 Faux trou.*Spam.*10\/12\/2026 par Julie Martin/)
  })

  it('saves a new limit, and only a new one', async () => {
    const wrapper = await mountIt()
    const save = () => wrapper.find('[data-testid="daily-limit-save"]')
    expect(save().attributes('disabled')).toBeDefined()
    await wrapper.find('[data-testid="daily-limit"]').setValue('8')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(saveLimit).toHaveBeenCalledWith(8)
    expect(save().attributes('disabled')).toBeDefined()
  })

  it.each(['0', '51', '2.5', ''])('refuses « %s »', async (value) => {
    const wrapper = await mountIt()
    await wrapper.find('[data-testid="daily-limit"]').setValue(value)
    await wrapper.find('form').trigger('submit')
    expect(saveLimit).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Entre 1 et 50.')
  })

  it('removes the row once lifted, and keeps it when the server refuses', async () => {
    const wrapper = await mountIt()
    const button = () => wrapper.find('[data-testid="blocked-author"] button')
    removeBlock.mockResolvedValueOnce(false)
    await button().trigger('click')
    await flushPromises()
    expect(button().exists()).toBe(true)
    await button().trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="blocked-author"]').exists()).toBe(false)
  })

  it('offers to retry rather than showing a limit that was never read', async () => {
    load.mockRejectedValueOnce(new Error('down'))
    const wrapper = await mountIt()
    expect(wrapper.find('[data-testid="daily-limit"]').exists()).toBe(false)
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="daily-limit"]').exists()).toBe(true)
  })
})
