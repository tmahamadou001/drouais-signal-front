import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ServiceCard from './ServiceCard.vue'

const candidates = [
  { userId: 'u1', name: null, email: 'sans-nom@exemple.fr', role: 'agent' },
  { userId: 'u2', name: 'Julie Martin', role: 'agent' },
]
const service = { id: 's1', name: 'Voirie', color: null, description: null, memberIds: ['u1'], routedCategories: [], reportCount: 0 }

describe('ServiceCard — members with no name', () => {
  it('shows their e-mail address, in the list and in the picker', () => {
    const wrapper = mount(ServiceCard, { props: { service: service as never, candidates: [...candidates] as never, categoryLabel: (slug: string) => slug }, global: { stubs: { AppIcon: true } } })

    expect(wrapper.text()).toContain('sans-nom@exemple.fr')
    expect(wrapper.text()).not.toContain('Membre sans nom')

    const wrapperPicker = mount(ServiceCard, { props: { service: { ...service, memberIds: [] } as never, candidates: [...candidates] as never, categoryLabel: (slug: string) => slug }, global: { stubs: { AppIcon: true } } })
    const options = wrapperPicker.findAll('option').map((option) => option.text())
    expect(options).toContain('sans-nom@exemple.fr')
    expect(options).toContain('Julie Martin')
  })
})
