import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const apiFetch = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useApi', () => ({ useApi: () => ({ apiFetch }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))

import ModerationAdminView from './ModerationAdminView.vue'

/** A queue of `total` reports, served page by page like the API does. */
function queue(total: number) {
  apiFetch.mockImplementation(async (path: string) => {
    const params = new URL(path, 'http://x').searchParams
    const page = Number(params.get('page'))
    const limit = Number(params.get('limit'))
    const count = Math.max(Math.min(total - (page - 1) * limit, limit), 0)
    return {
      data: Array.from({ length: count }, (_, i) => ({ id: `${page}-${i}`, title: 't' })),
      pagination: { total },
    }
  })
}

async function view() {
  const wrapper = mount(ModerationAdminView, {
    global: { stubs: { AdminPageHeader: true, ModerationCard: true, AppIcon: true, AppSkeleton: true } },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => vi.clearAllMocks())

describe('ModerationAdminView pagination', () => {
  it('reaches every report, page after page', async () => {
    queue(32)
    const wrapper = await view()
    expect(wrapper.text()).toContain('1 – 15 sur 32')

    const next = () => wrapper.find('[aria-label="Page suivante"]')
    await next().trigger('click')
    await flushPromises()
    await next().trigger('click')
    await flushPromises()

    expect(apiFetch).toHaveBeenLastCalledWith('/api/moderation/reports?page=3&limit=15')
    expect(wrapper.text()).toContain('31 – 32 sur 32')
    expect(next().attributes('disabled')).toBeDefined()
  })

  it('shows no pager when everything fits on one page', async () => {
    queue(4)
    const wrapper = await view()

    expect(wrapper.find('[aria-label="Pagination"]').exists()).toBe(false)
  })

  it('falls back to the last page when the current one has emptied', async () => {
    queue(20)
    const wrapper = await view()
    queue(10)
    await wrapper.find('[aria-label="Page suivante"]').trigger('click')
    await flushPromises()

    expect(apiFetch).toHaveBeenLastCalledWith('/api/moderation/reports?page=1&limit=15')
  })
})
