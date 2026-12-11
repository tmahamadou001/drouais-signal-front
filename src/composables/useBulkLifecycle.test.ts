import { describe, it, expect, vi, beforeEach } from 'vitest'

const { apiFetch, invalidateCachePattern, toast } = vi.hoisted(() => ({
  apiFetch: vi.fn(), invalidateCachePattern: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('@/composables/useApi', () => ({ useApi: () => ({ apiFetch, invalidateCachePattern }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => toast }))

import { CHUNK_SIZE, useBulkLifecycle } from './useBulkLifecycle'

beforeEach(() => vi.clearAllMocks())

describe('useBulkLifecycle', () => {
  it('cancels a selection with one reason, then refreshes the list', async () => {
    apiFetch.mockResolvedValue({ data: { done: ['a', 'b'], failed: [] } })
    const onDone = vi.fn()
    const { closeMany, saving } = useBulkLifecycle(onDone)

    expect(await closeMany(['a', 'b'], 'annule', 'Voie privée')).toBe(true)

    expect(apiFetch).toHaveBeenCalledWith('/api/reports/close', { method: 'POST', body: { ids: ['a', 'b'], status: 'annule', comment: 'Voie privée' } })
    expect(toast.success).toHaveBeenCalledWith('2 signalements annulés')
    expect(onDone).toHaveBeenCalled()
    expect(invalidateCachePattern).toHaveBeenCalled()
    expect(saving.value).toBe(false)
  })

  it('says it in the singular for one row', async () => {
    apiFetch.mockResolvedValue({ data: { done: ['a'], failed: [] } })
    await useBulkLifecycle(vi.fn()).closeMany(['a'], 'indesirable', 'Spam')
    expect(toast.success).toHaveBeenCalledWith('1 signalement classé indésirable')
  })

  it('tells a partial result with the reason of the first refusal', async () => {
    apiFetch.mockResolvedValue({ data: { done: ['a'], failed: [{ id: 'b', code: 'status_final', message: 'déjà clos' }] } })
    expect(await useBulkLifecycle(vi.fn()).closeMany(['a', 'b'], 'annule', 'x')).toBe(true)
    expect(toast.info).toHaveBeenCalledWith('1 signalement annulé, 1 refusé', 'déjà clos')
  })

  it('reports false, and the reason, when nothing passed — so the dialog stays open', async () => {
    apiFetch.mockResolvedValue({ data: { done: [], failed: [{ id: 'a', code: 'status_final', message: 'déjà clos' }] } })
    expect(await useBulkLifecycle(vi.fn()).closeMany(['a'], 'annule', 'x')).toBe(false)
    expect(toast.error).toHaveBeenCalledWith('Rien n’a pu être fait', 'déjà clos')
  })

  it('merges a selection into the main report', async () => {
    apiFetch.mockResolvedValue({ data: { done: ['a', 'b', 'c'], failed: [] } })
    await useBulkLifecycle(vi.fn()).mergeMany(['a', 'b', 'c'], 'main')
    expect(apiFetch).toHaveBeenCalledWith('/api/reports/merge', { method: 'POST', body: { ids: ['a', 'b', 'c'], targetId: 'main' } })
    expect(toast.success).toHaveBeenCalledWith('3 doublons fusionnés')
  })

  it('fails with a readable message on a network error', async () => {
    apiFetch.mockRejectedValue({ message: 'Failed to fetch' })
    expect(await useBulkLifecycle(vi.fn()).mergeMany(['a'], 'm')).toBe(false)
    expect(toast.error).toHaveBeenCalledWith('Action impossible', 'Réessayez dans un instant.')
  })

  it('sends a large selection in chunks, in order, and tells the total once', async () => {
    const ids = Array.from({ length: 45 }, (_, i) => `r${i}`)
    const seen: unknown[] = []
    const bulk = useBulkLifecycle(vi.fn())
    apiFetch.mockImplementation((_path: string, { body }: { body: { ids: string[] } }) => {
      seen.push({ ...bulk.progress.value })
      return Promise.resolve({ data: { done: body.ids, failed: [] } })
    })

    expect(await bulk.closeMany(ids, 'annule', 'x')).toBe(true)

    expect(apiFetch.mock.calls.map(([, o]) => o.body.ids.length)).toEqual([CHUNK_SIZE, CHUNK_SIZE, 5])
    expect(apiFetch.mock.calls.flatMap(([, o]) => o.body.ids)).toEqual(ids)
    expect(seen).toEqual([{ done: 0, total: 45 }, { done: 20, total: 45 }, { done: 40, total: 45 }])
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalledWith('45 signalements annulés')
    expect(bulk.progress.value).toBeNull()
  })

  it('when the network drops midway, says what went through and keeps only the rest to do', async () => {
    const ids = Array.from({ length: 45 }, (_, i) => `r${i}`)
    const onDone = vi.fn()
    apiFetch.mockResolvedValueOnce({ data: { done: ids.slice(0, 20), failed: [] } }).mockRejectedValue({ message: 'Failed to fetch' })

    await useBulkLifecycle(onDone).closeMany(ids, 'annule', 'x')

    expect(apiFetch).toHaveBeenCalledTimes(2)
    expect(onDone).toHaveBeenCalledWith(ids.slice(0, 20))
    expect(toast.error).toHaveBeenCalledWith('Interrompu : 20 signalements annulés sur 45', 'Réessayez dans un instant.')
  })
})
