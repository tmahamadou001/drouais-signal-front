import { ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import type { AbuseSettings } from '@/types/team'

/** Limite quotidienne et auteurs bloqués. Chaque geste dit ce qu'il a fait, ou pourquoi il a échoué. */
export function useAbuse() {
  const { apiFetch, invalidateCache } = useApi()
  const toast = useToast()
  const saving = ref(false)

  async function run(action: () => Promise<unknown>, failed: string, done: [string, string?]): Promise<boolean> {
    saving.value = true
    try {
      await action()
      toast.success(...done)
      return true
    } catch (err) {
      const message = (err as { message?: string })?.message
      toast.error(failed, message && message !== 'Failed to fetch' ? message : 'Réessayez dans un instant.')
      return false
    } finally {
      saving.value = false
    }
  }

  const load = () => apiFetch<AbuseSettings>('/api/abuse')

  const block = (reportId: string, reason: string) =>
    run(async () => {
      await apiFetch(`/api/reports/${reportId}/block-author`, { method: 'POST', body: { reason } })
      invalidateCache(`/api/reports/${reportId}`)
    }, 'Blocage impossible', ['Auteur bloqué', 'Cette personne ne peut plus envoyer de signalement à votre commune.'])

  const unblock = (reportId: string) =>
    run(async () => {
      await apiFetch(`/api/reports/${reportId}/block-author`, { method: 'DELETE' })
      invalidateCache(`/api/reports/${reportId}`)
    }, 'Déblocage impossible', ['Auteur débloqué'])

  const removeBlock = (blockId: string) =>
    run(() => apiFetch(`/api/abuse/blocks/${blockId}`, { method: 'DELETE' }), 'Déblocage impossible', ['Auteur débloqué'])

  const saveLimit = (dailyLimit: number) =>
    run(() => apiFetch('/api/abuse/daily-limit', { method: 'PUT', body: { dailyLimit } }), 'Enregistrement impossible', ['Limite enregistrée'])

  return { saving, load, block, unblock, removeBlock, saveLimit }
}
