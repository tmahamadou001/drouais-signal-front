import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const { block, unblock } = vi.hoisted(() => ({ block: vi.fn(), unblock: vi.fn() }))
vi.mock('@/composables/useAbuse', async () => {
  const { ref } = await import('vue')
  return { useAbuse: () => ({ saving: ref(false), block, unblock }) }
})

import AuthorBlock from './AuthorBlock.vue'

const mountIt = (author: unknown) =>
  mount(AuthorBlock, { props: { reportId: 'r1', author: author as never }, global: { stubs: { AppIcon: true, Teleport: true } } })

beforeEach(() => { vi.clearAllMocks(); block.mockResolvedValue(true); unblock.mockResolvedValue(true) })

describe('AuthorBlock', () => {
  it.each([undefined, null, { blockable: false, blocked: false }])('shows nothing when there is nobody to block (%s)', (author) => {
    expect(mountIt(author).find('[data-testid="author-block"]').exists()).toBe(false)
  })

  it('asks for a reason before blocking, then has the panel reload', async () => {
    const wrapper = mountIt({ blockable: true, blocked: false })
    await wrapper.find('[data-testid="author-block-toggle"]').trigger('click')
    expect(block).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="lifecycle-submit"]').attributes('disabled')).toBeDefined()

    await wrapper.find('[data-testid="lifecycle-text"]').setValue('Dix faux signalements')
    await wrapper.find('[data-testid="lifecycle-dialog"]').trigger('submit')
    await flushPromises()

    expect(block).toHaveBeenCalledWith('r1', 'Dix faux signalements')
    expect(wrapper.emitted('changed')).toHaveLength(1)
    expect(wrapper.find('[data-testid="lifecycle-dialog"]').exists()).toBe(false)
  })

  it('keeps the dialog and what was typed when the server refuses', async () => {
    block.mockResolvedValue(false)
    const wrapper = mountIt({ blockable: true, blocked: false })
    await wrapper.find('[data-testid="author-block-toggle"]').trigger('click')
    await wrapper.find('[data-testid="lifecycle-text"]').setValue('Spam')
    await wrapper.find('[data-testid="lifecycle-dialog"]').trigger('submit')
    await flushPromises()

    expect(wrapper.emitted('changed')).toBeUndefined()
    expect((wrapper.find('[data-testid="lifecycle-text"]').element as HTMLTextAreaElement).value).toBe('Spam')
  })

  it('says the author is blocked, and lifts it', async () => {
    const wrapper = mountIt({ blockable: true, blocked: true })
    expect(wrapper.text()).toContain('Auteur bloqué')
    await wrapper.find('[data-testid="author-block-toggle"]').trigger('click')
    await flushPromises()
    expect(unblock).toHaveBeenCalledWith('r1')
    expect(wrapper.emitted('changed')).toHaveLength(1)
  })
})
