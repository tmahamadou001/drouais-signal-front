import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SelectionBanner from './SelectionBanner.vue'
import ReportsBulkBar from './ReportsBulkBar.vue'

const banner = (props = {}) => mount(SelectionBanner, {
  props: { count: 15, total: 128, canExtend: false, tooMany: false, extended: false, extending: false, filterLabel: '', ...props },
})

describe('SelectionBanner', () => {
  it('stays silent when there is nothing to add', () => {
    expect(banner().find('[data-testid="selection-banner"]').exists()).toBe(false)
  })

  it('offers all the results', async () => {
    const w = banner({ canExtend: true })
    expect(w.text()).toContain('Sélectionner les 128 résultats')
    await w.find('[data-testid="selection-extend"]').trigger('click')
    expect(w.emitted('extend')).toHaveLength(1)
  })

  it('beyond the maximum, asks to narrow instead of offering', () => {
    const w = banner({ canExtend: true, tooMany: true, total: 340 })
    expect(w.find('[data-testid="selection-extend"]').exists()).toBe(false)
    expect(w.text()).toContain('200 au maximum')
  })

  it('once extended, reminds the filters and lets go', async () => {
    const w = banner({ extended: true, count: 128, filterLabel: 'Voirie · En attente' })
    expect(w.text()).toContain('128 signalements')
    expect(w.text()).toContain('Voirie · En attente')
    await w.find('[data-testid="selection-clear"]').trigger('click')
    expect(w.emitted('clear')).toHaveLength(1)
  })
})

describe('ReportsBulkBar — hors sélection à la main', () => {
  const bar = (props = {}) => mount(ReportsBulkBar, { props: { loading: false, canDelete: true, ...props }, global: { stubs: { AppIcon: true } } })

  it('removes transmit, merge and delete, keeps take, cancel and spam', () => {
    const w = bar({ manualOnly: false })
    const labels = w.findAll('button').map((b) => b.text())
    expect(labels).toEqual(['Prendre en charge', 'Annuler', 'Indésirable'])
    expect(w.find('[data-testid="bulk-limit"]').exists()).toBe(true)
    expect(bar({ manualOnly: false, extended: true }).find('[data-testid="bulk-limit"]').exists()).toBe(false)
  })

  it('shows the progress of a long series', () => {
    expect(bar({ progress: { done: 12, total: 128 } }).text()).toContain('12 sur 128')
  })
})
