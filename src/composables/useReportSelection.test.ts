import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'

const { apiFetch, toast } = vi.hoisted(() => ({ apiFetch: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('@/composables/useApi', () => ({ useApi: () => ({ apiFetch }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => toast }))

import { MANUAL_LIMIT, MAX_SELECTION, useReportSelection } from './useReportSelection'

const row = (id: string, status = 'en_attente') => ({ id, status, category: 'voirie', assignee_id: null }) as never
const rows = (n: number) => Array.from({ length: n }, (_, i) => row(`r${i}`))

function make(total = 40) {
  const reports = ref([row('a'), row('b')] as never[])
  const filterKey = ref('sort=recent&status=en_attente')
  const selection = useReportSelection({ reports, total: ref(total), filterKey, appliedScope: ref('mine') })
  return { reports, filterKey, selection }
}

beforeEach(() => vi.clearAllMocks())

describe('useReportSelection', () => {
  it('remembers what was selected on a page no longer on screen', async () => {
    const { reports, selection } = make()
    selection.selectedIds.value = ['a']
    reports.value = [row('c', 'resolu')]
    await nextTick()
    selection.selectedIds.value = ['a', 'c']

    expect(selection.selected.value.map(({ id, status }) => [id, status])).toEqual([['a', 'en_attente'], ['c', 'resolu']])
  })

  it('offers the rest only once the whole page is ticked, and only if there is a rest', () => {
    const { selection } = make()
    selection.selectedIds.value = ['a']
    expect(selection.canExtend.value).toBe(false)
    selection.selectedIds.value = ['a', 'b']
    expect(selection.canExtend.value).toBe(true)

    const alone = make(2).selection
    alone.selectedIds.value = ['a', 'b']
    expect(alone.canExtend.value).toBe(false)
  })

  it('extends with the filters and the scope on screen', async () => {
    const { selection } = make()
    apiFetch.mockResolvedValue({ data: rows(40) })

    await selection.extend()

    expect(apiFetch).toHaveBeenCalledWith('/api/admin/reports/selection?sort=recent&status=en_attente&scope=mine')
    expect(selection.selectedIds.value).toHaveLength(40)
    expect(selection.selected.value).toHaveLength(40)
    expect(selection.extended.value).toBe(true)
    expect(selection.manualOnly.value).toBe(false)
  })

  it('never asks beyond the maximum', async () => {
    const { selection } = make(MAX_SELECTION + 1)
    expect(selection.tooMany.value).toBe(true)
    await selection.extend()
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('drops an answer that arrives after the filters changed', async () => {
    const { selection } = make()
    let answer: (v: unknown) => void = () => {}
    apiFetch.mockReturnValue(new Promise((resolve) => { answer = resolve }))

    const pending = selection.extend()
    selection.clear()
    answer({ data: rows(40) })
    await pending

    expect(selection.selectedIds.value).toEqual([])
    expect(selection.extended.value).toBe(false)
    expect(selection.extending.value).toBe(false)
  })

  it('keeps the page selection and says why when the server refuses', async () => {
    const { selection } = make()
    selection.selectedIds.value = ['a', 'b']
    apiFetch.mockRejectedValue(new Error('affinez les filtres'))

    await selection.extend()

    expect(selection.selectedIds.value).toEqual(['a', 'b'])
    expect(toast.error).toHaveBeenCalledWith('Sélection impossible', 'affinez les filtres')
  })

  it('an emptied selection is no longer « all the results »', async () => {
    const { selection } = make()
    apiFetch.mockResolvedValue({ data: rows(3) })
    await selection.extend()
    selection.remove(['r0', 'r1'])
    expect(selection.extended.value).toBe(true)
    selection.remove(['r2'])
    expect(selection.extended.value).toBe(false)
  })

  it('transmit, merge and delete stop at fifty picked by hand', () => {
    const { selection } = make()
    selection.selectedIds.value = Array.from({ length: MANUAL_LIMIT }, (_, i) => `x${i}`)
    expect(selection.manualOnly.value).toBe(true)
    selection.selectedIds.value = [...selection.selectedIds.value, 'one-more']
    expect(selection.manualOnly.value).toBe(false)
  })
})
