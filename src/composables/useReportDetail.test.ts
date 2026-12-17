import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/composables/useApi', () => ({ useApi: () => ({ apiFetch }) }))
vi.mock('@/composables/useTenantCategories', () => ({
  useTenantCategories: () => ({
    getCategorySla: () => 48,
    isOverdue: (r: { created_at: string }) => Date.now() - Date.parse(r.created_at) > 48 * 3600_000,
  }),
}))

import { useReportDetail } from './useReportDetail'
import type { Report } from '@/types'

const DAY = 86_400_000
const row = (over: Partial<Report> = {}) =>
  ({ id: 'r1', category: 'voirie', created_at: new Date(Date.now() - 5 * DAY).toISOString(), source: 'citizen', ...over }) as Report

beforeEach(() => { apiFetch.mockReset() })

describe('useReportDetail', () => {
  it('counts whole days past the deadline', () => {
    const d = useReportDetail(ref(row()), vi.fn())
    expect(d.overdue.value).toBe(true)
    expect(d.overdueDays.value).toBe(3)
  })

  it('takes the detail over the list copy and hands it back', async () => {
    const fresh = row({ status: 'resolu' } as Partial<Report>)
    apiFetch.mockResolvedValue({ report: fresh, history: [], contact: { channel: 'none', reachable: false } })
    const onRefreshed = vi.fn()
    const d = useReportDetail(ref(row()), onRefreshed)

    await d.loadDetail('r1')

    expect(d.report.value).toEqual(fresh)
    expect(onRefreshed).toHaveBeenCalledWith(fresh)
    expect(d.citizenUnreachable.value).toBe(true)
    expect(d.historyLoading.value).toBe(false)
  })

  it('drops a response for a report that is no longer open', async () => {
    const listReport = ref<Report | null>(row())
    apiFetch.mockImplementation(async () => {
      listReport.value = row({ id: 'r2' })
      return { report: row({ title: 'stale' } as Partial<Report>), history: [{ id: 'h' }], contact: null }
    })
    const onRefreshed = vi.fn()
    const d = useReportDetail(listReport, onRefreshed)

    await d.loadDetail('r1')

    expect(onRefreshed).not.toHaveBeenCalled()
    expect(d.history.value).toEqual([])
  })

  it('never stays loading after a failure', async () => {
    apiFetch.mockImplementation(async () => { throw new Error('down') })
    const d = useReportDetail(ref(row()), vi.fn())

    await d.loadDetail('r1')

    expect(d.historyLoading.value).toBe(false)
    expect(d.contact.value).toBeNull()
  })

  it('knows a report typed in by the commune has nobody to write to', () => {
    expect(useReportDetail(ref(row({ source: 'agent' } as Partial<Report>)), vi.fn()).noCitizen.value).toBe(true)
  })
})
