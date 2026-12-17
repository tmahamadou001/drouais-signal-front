import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DetailFooter from './DetailFooter.vue'

const stubs = {
  ReportComposer: { name: 'ReportComposer', template: '<div data-testid="citizen" />', methods: { reset() {}, setPhoto() {} } },
  InternalComposer: { name: 'InternalComposer', template: '<div data-testid="internal" />', methods: { reset() {} } },
  NoCitizenNote: { template: '<div data-testid="nobody" />' },
  ReportActions: { name: 'ReportActions', template: '<div data-testid="actions" />' },
}

function footer(props: Record<string, unknown> = {}) {
  return mount(DetailFooter, {
    props: {
      report: { id: 'r1' } as any, view: 'messages', thread: 'citizen', noCitizen: false, loading: false,
      configuredRecipients: [], sending: false, uploading: false, unreachable: false,
      internalSending: false, internalError: null, ...props,
    },
    global: { stubs },
  })
}

const shown = (w: ReturnType<typeof footer>) =>
  ['citizen', 'internal', 'nobody', 'actions'].filter((id) => w.find(`[data-testid="${id}"]`).exists())

describe('DetailFooter', () => {
  it('writes to the resident on the citizen thread', () => {
    expect(shown(footer())).toEqual(['citizen', 'actions'])
  })

  it('writes to the team on the internal thread, and shows its error', () => {
    const w = footer({ thread: 'internal', internalError: 'Refusé' })
    expect(shown(w)).toEqual(['internal', 'actions'])
    expect(w.get('[role="alert"]').text()).toBe('Refusé')
  })

  it('explains there is nobody to write to on a report the commune typed in', () => {
    expect(shown(footer({ noCitizen: true }))).toEqual(['nobody', 'actions'])
  })

  it('keeps only the actions outside the conversation', () => {
    expect(shown(footer({ view: 'overview' }))).toEqual(['actions'])
    expect(shown(footer({ view: 'journal' }))).toEqual(['actions'])
  })

  it('relays the actions', async () => {
    const w = footer({ view: 'overview' })
    const actions = w.findComponent({ name: 'ReportActions' })
    actions.vm.$emit('updateStatus', 'resolu', 'ok')
    actions.vm.$emit('transmit')
    expect(w.emitted('updateStatus')?.[0]).toEqual(['resolu', 'ok'])
    expect(w.emitted('transmit')).toHaveLength(1)
  })
})
