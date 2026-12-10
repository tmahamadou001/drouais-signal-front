import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const apiFetch = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useApi', () => ({ useApi: () => ({ apiFetch }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))

import ModerationAdminView from './ModerationAdminView.vue'
import EmailChips from '@/components/admin/EmailChips.vue'

const COMMUNES = [{ slug: 'dreux', name: 'Dreux' }, { slug: 'la-loupe', name: 'La Loupe' }]
const answer = (title: string, total = 40) => ({ data: [{ id: title, title }], communes: COMMUNES, pagination: { total } })
const lastQuery = () => Object.fromEntries(new URL(apiFetch.mock.lastCall![0], 'http://x').searchParams)

async function view() {
  const wrapper = mount(ModerationAdminView, {
    global: { stubs: { AdminPageHeader: true, AppIcon: true, AppSkeleton: true, ModerationCard: { props: ['item'], template: '<article>{{ item.title }}</article>' } } },
  })
  await flushPromises()
  const pick = async (name: string) => {
    await wrapper.find('[data-testid="filter-commune"] button').trigger('click')
    await wrapper.findAll('[data-testid="filter-commune"] button').find((one) => one.text() === name)!.trigger('click')
  }
  return { wrapper, pick }
}

beforeEach(() => { vi.clearAllMocks(); apiFetch.mockResolvedValue(answer('Trou')) })

describe('filtering the moderation queue', () => {
  it('asks for one commune and a period, from the first page', async () => {
    const { wrapper, pick } = await view()
    await wrapper.find('[aria-label="Page suivante"]').trigger('click')
    await flushPromises()
    expect(lastQuery().page).toBe('2')

    await pick('Dreux')
    await flushPromises()
    await wrapper.find('[data-testid="filter-from"]').setValue('2026-08-01')
    await wrapper.find('[data-testid="filter-to"]').setValue('2026-08-31')
    await flushPromises()
    expect(lastQuery()).toEqual({ page: '1', limit: '15', tenant: 'dreux', from: '2026-08-01', to: '2026-08-31' })

    await wrapper.find('[data-testid="reset-filters"]').trigger('click')
    expect(lastQuery()).toEqual({ page: '1', limit: '15' })
  })

  it('does not say the queue is empty when only the filter is', async () => {
    const { wrapper, pick } = await view()
    apiFetch.mockResolvedValue({ data: [], communes: COMMUNES, pagination: { total: 0 } })
    await pick('La Loupe')
    await flushPromises()
    expect(wrapper.text()).toContain('Aucun signalement ne correspond')
    expect(wrapper.text()).not.toContain('Rien à modérer')
  })

  it('ignores a slow answer to a filter already left', async () => {
    const { wrapper, pick } = await view()
    let slow!: (value: unknown) => void
    apiFetch.mockReturnValueOnce(new Promise((resolve) => { slow = resolve })).mockResolvedValueOnce(answer('De La Loupe'))
    await pick('Dreux')
    await pick('La Loupe')
    await flushPromises()
    slow(answer('De Dreux'))
    await flushPromises()
    expect(wrapper.text()).toContain('De La Loupe')
    expect(wrapper.text()).not.toContain('De Dreux')
  })

  it('clears the list when the reading fails', async () => {
    const { wrapper, pick } = await view()
    apiFetch.mockRejectedValueOnce(new Error('Panne'))
    await pick('Dreux')
    await flushPromises()
    expect(wrapper.text()).toContain('Panne')
    expect(wrapper.find('article').exists()).toBe(false)
  })
})

describe('EmailChips', () => {
  it('gives each address its own chip', () => {
    const wrapper = mount(EmailChips, { props: { emails: ['a@mairie.fr', 'b@mairie.fr'] }, global: { stubs: { AppIcon: true } } })
    expect(wrapper.findAll('[data-testid="email-chip"]').map((chip) => chip.text())).toEqual(['a@mairie.fr', 'b@mairie.fr'])
  })
})
