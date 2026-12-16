import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { computed, ref } from 'vue'

const store = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), remove: vi.fn() }))
const list = ref<any[]>([])
vi.mock('@/composables/useReplyTemplates', () => ({
  useReplyTemplates: () => ({
    templates: list, loading: ref(false), ...store,
    citizenTemplates: computed(() => list.value.filter((t) => (t.audience ?? 'citizen') === 'citizen')),
    publicTemplates: computed(() => list.value.filter((t) => t.audience === 'public')),
  }),
}))

import TemplatesAdminView from './TemplatesAdminView.vue'

const stubs = { AppIcon: true, AppModal: true, Teleport: true, AdminPageHeader: { template: '<header><slot name="actions" /></header>' } }
beforeEach(() => { vi.clearAllMocks(); list.value = []; store.save.mockResolvedValue(true); store.remove.mockResolvedValue(true) })

describe('TemplatesAdminView', () => {
  it('shows both kinds, each with its own empty state', () => {
    const wrapper = mount(TemplatesAdminView, { global: { stubs } })
    expect(wrapper.find('[data-testid="templates-citizen"]').text()).toContain('Aucune réponse type')
    expect(wrapper.find('[data-testid="templates-public"]').text()).toContain('Aucune information type')
  })

  it('files each template under its kind', () => {
    list.value = [
      { id: 't1', title: 'Accusé', body: 'Bien reçu', audience: 'citizen', updatedAt: '' },
      { id: 't2', title: 'Pièce', body: 'Commandée', audience: 'public', updatedAt: '' },
    ]
    const wrapper = mount(TemplatesAdminView, { global: { stubs } })
    expect(wrapper.find('[data-testid="templates-citizen"]').text()).toContain('Bien reçu')
    expect(wrapper.find('[data-testid="templates-public"]').text()).toContain('Commandée')
    expect(wrapper.find('[data-testid="templates-public"]').text()).not.toContain('Bien reçu')
  })

  it('creates a public template from its section, and blocks personal data', async () => {
    const wrapper = mount(TemplatesAdminView, { global: { stubs } })
    await wrapper.find('[data-testid="new-public"]').trigger('click')
    expect((wrapper.find('[data-testid="audience-public"]').element as HTMLInputElement).checked).toBe(true)
    await wrapper.find('[data-testid="template-title"]').setValue('Pièce')
    await wrapper.find('[data-testid="template-body"]').setValue('Appelez le 02 37 00 00 00')
    expect(wrapper.find('[data-testid="template-personal"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="template-submit"]').attributes('disabled')).toBeDefined()

    await wrapper.find('[data-testid="template-body"]').setValue('La pièce est commandée.')
    await wrapper.find('[data-testid="template-form"]').trigger('submit')
    await flushPromises()
    expect(store.save).toHaveBeenCalledWith({ title: 'Pièce', body: 'La pièce est commandée.', audience: 'public' }, undefined)
  })

  it('lists the templates', () => {
    list.value = [{ id: 't1', title: 'Accusé', body: 'Bien reçu', audience: 'citizen', updatedAt: '' }]
    const wrapper = mount(TemplatesAdminView, { global: { stubs } })
    expect(wrapper.findAll('[data-testid="template-row"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('Bien reçu')
  })

  it('creates a template, trimmed', async () => {
    const wrapper = mount(TemplatesAdminView, { global: { stubs } })
    await wrapper.find('[data-testid="new-template"]').trigger('click')
    await wrapper.find('[data-testid="template-title"]').setValue('  Accusé  ')
    await wrapper.find('[data-testid="template-body"]').setValue('  Bien reçu  ')
    await wrapper.find('[data-testid="template-form"]').trigger('submit')
    await flushPromises()

    expect(store.save).toHaveBeenCalledWith({ title: 'Accusé', body: 'Bien reçu', audience: 'citizen' }, undefined)
    expect(wrapper.find('[data-testid="template-form"]').exists()).toBe(false)
  })

  it('edits an existing one by id, and keeps the form open if saving fails', async () => {
    list.value = [{ id: 't1', title: 'Accusé', body: 'Bien reçu', audience: 'citizen', updatedAt: '' }]
    store.save.mockResolvedValue(false)
    const wrapper = mount(TemplatesAdminView, { global: { stubs } })
    await wrapper.find('[data-testid="template-row"] button').trigger('click')
    expect((wrapper.find('[data-testid="template-title"]').element as HTMLInputElement).value).toBe('Accusé')
    await wrapper.find('[data-testid="template-form"]').trigger('submit')
    await flushPromises()

    expect(store.save).toHaveBeenCalledWith({ title: 'Accusé', body: 'Bien reçu', audience: 'citizen' }, 't1')
    expect(wrapper.find('[data-testid="template-form"]').exists()).toBe(true)
  })

  it('does not submit an empty form', async () => {
    const wrapper = mount(TemplatesAdminView, { global: { stubs } })
    await wrapper.find('[data-testid="new-template"]').trigger('click')
    expect(wrapper.find('[data-testid="template-submit"]').attributes('disabled')).toBeDefined()
  })
})
