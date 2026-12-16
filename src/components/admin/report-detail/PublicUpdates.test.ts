import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const { apiFetch, toast } = vi.hoisted(() => ({ apiFetch: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('@/composables/useApi', () => ({ useApi: () => ({ apiFetch, invalidateCache: vi.fn() }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => toast }))

import PublicUpdates from './PublicUpdates.vue'

const update = (extra = {}) => ({ id: 'p1', body: 'Pièce commandée.', createdAt: '2026-12-12T10:00:00Z', editedAt: null, authorId: 'julie', authorName: 'Julie Martin', ...extra })
const make = (props = {}) => mount(PublicUpdates, {
  props: { reportId: 'r1', initial: [update()], canAct: true, isAdmin: false, userId: 'julie', canPublish: true, ...props },
  global: { stubs: { AppIcon: true } },
})

beforeEach(() => vi.clearAllMocks())

describe('PublicUpdates', () => {
  it('shows the updates with their author to the team', () => {
    const w = make()
    expect(w.text()).toContain('Pièce commandée.')
    expect(w.text()).toContain('Julie Martin')
  })

  it('stays silent with nothing to show and nothing to do', () => {
    expect(make({ initial: [], canPublish: false }).find('[data-testid="public-updates"]').exists()).toBe(false)
    expect(make({ initial: [], canAct: false }).find('[data-testid="public-updates"]').exists()).toBe(false)
  })

  it('publishes and adds the update to the list', async () => {
    apiFetch.mockResolvedValue({ data: update({ id: 'p2', body: 'Livrée.' }) })
    const w = make()
    await w.get('[data-testid="public-update-add"]').trigger('click')
    await w.get('textarea').setValue('  Livrée.  ')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(apiFetch).toHaveBeenCalledWith('/api/reports/r1/updates', { method: 'POST', body: { body: 'Livrée.' } })
    expect(w.findAll('[data-testid="public-update"]')).toHaveLength(2)
  })

  it('blocks a phone number before sending', async () => {
    const w = make()
    await w.get('[data-testid="public-update-add"]').trigger('click')
    await w.get('textarea').setValue('Appelez le 06 12 34 56 78')
    expect(w.find('[data-testid="public-update-personal"]').exists()).toBe(true)
    expect(w.get('[data-testid="public-update-submit"]').attributes('disabled')).toBeDefined()
  })

  it('offers edit and retract to the author or an admin only', () => {
    expect(make({ userId: 'paul' }).find('[data-testid="public-update-edit"]').exists()).toBe(false)
    expect(make({ userId: 'paul', isAdmin: true }).find('[data-testid="public-update-edit"]').exists()).toBe(true)
  })

  it('asks before retracting, then removes it', async () => {
    apiFetch.mockResolvedValue(undefined)
    const w = make()
    await w.get('[data-testid="public-update-retract"]').trigger('click')
    expect(apiFetch).not.toHaveBeenCalled()
    await w.get('[data-testid="public-update-confirm"]').trigger('click')
    await flushPromises()
    expect(apiFetch).toHaveBeenCalledWith('/api/reports/r1/updates/p1', { method: 'DELETE' })
    expect(w.findAll('[data-testid="public-update"]')).toHaveLength(0)
  })

  it('hides publishing on a closed or unpublished report', () => {
    expect(make({ canPublish: false }).find('[data-testid="public-update-add"]').exists()).toBe(false)
  })

  it('relays the server refusal', async () => {
    apiFetch.mockRejectedValue({ message: 'Ce signalement est clos.' })
    const w = make()
    await w.get('[data-testid="public-update-add"]').trigger('click')
    await w.get('textarea').setValue('x')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith('Publication impossible', 'Ce signalement est clos.')
  })
})
