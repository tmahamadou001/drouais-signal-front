import { ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import type { PublicUpdate } from '@/types/publicUpdate'

/** Publish, correct and retract a report's public updates. Each action says what it did. */
export function usePublicUpdates(reportId: () => string) {
  const { apiFetch, invalidateCache } = useApi()
  const toast = useToast()
  const updates = ref<PublicUpdate[]>([])
  const saving = ref(false)

  const reason = (err: unknown) => {
    const message = (err as { message?: string })?.message
    return message && message !== 'Failed to fetch' ? message : 'Réessayez dans un instant.'
  }

  async function run<T>(action: () => Promise<T>, failure: string): Promise<T | null> {
    saving.value = true
    try {
      const result = await action()
      invalidateCache(`/api/reports/${reportId()}`)
      return result
    } catch (err) {
      toast.error(failure, reason(err))
      return null
    } finally {
      saving.value = false
    }
  }

  async function publish(body: string): Promise<boolean> {
    const res = await run(() => apiFetch<{ data: PublicUpdate }>(`/api/reports/${reportId()}/updates`, { method: 'POST', body: { body } }), 'Publication impossible')
    if (!res) return false
    updates.value = [...updates.value, res.data]
    toast.success('Information publiée', 'Visible par tous ; l’auteur et ceux qui suivent sont prévenus.')
    return true
  }

  async function edit(id: string, body: string): Promise<boolean> {
    const res = await run(() => apiFetch<{ data: PublicUpdate }>(`/api/reports/${reportId()}/updates/${id}`, { method: 'PATCH', body: { body } }), 'Modification impossible')
    if (!res) return false
    updates.value = updates.value.map((u) => (u.id === id ? { ...u, ...res.data } : u))
    toast.success('Information corrigée', 'Personne n’est prévenu de nouveau.')
    return true
  }

  async function retract(id: string): Promise<boolean> {
    const res = await run(() => apiFetch(`/api/reports/${reportId()}/updates/${id}`, { method: 'DELETE' }).then(() => true), 'Retrait impossible')
    if (!res) return false
    updates.value = updates.value.filter((u) => u.id !== id)
    toast.success('Information retirée', 'Elle n’est plus visible.')
    return true
  }

  return { updates, saving, publish, edit, retract }
}
