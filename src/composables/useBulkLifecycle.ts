import { ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'

export interface BulkResult {
  done: string[]
  failed: { id: string; code: string; message: string }[]
}

export interface BulkProgress { done: number; total: number }

/** Le serveur en accepte 50 ; par 20, l'avancement affiché bouge et aucune requête ne dure. */
export const CHUNK_SIZE = 20

/**
 * Annuler, classer indésirable ou fusionner depuis le tableau — une ligne ou une
 * sélection, par le même chemin : une ligne est une sélection d'un.
 *
 * La sélection part par paquets. Le serveur traite chacun signalement par signalement et
 * rend ce qui est passé et, pour le reste, pourquoi. L'écran le dit tel quel : « 4 annulés,
 * 1 refusé » avec le motif du refus. `onDone` reçoit ce qui est **passé** : le reste demeure
 * coché, pour que l'agent voie ce qu'il lui reste à faire.
 */
export function useBulkLifecycle(onDone: (done: string[]) => Promise<void> | void) {
  const { apiFetch, invalidateCachePattern } = useApi()
  const toast = useToast()
  const saving = ref(false)
  const progress = ref<BulkProgress | null>(null)

  const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

  /** Dit le résultat, et rend vrai si au moins un signalement est passé. */
  function report(result: BulkResult, verb: { one: string; many: string }): boolean {
    const { done, failed } = result
    if (failed.length === 0) {
      toast.success(`${plural(done.length, verb.one, verb.many)}`)
    } else if (done.length === 0) {
      toast.error('Rien n’a pu être fait', failed[0].message)
    } else {
      toast.info(
        `${plural(done.length, verb.one, verb.many)}, ${plural(failed.length, 'refusé', 'refusés')}`,
        failed[0].message
      )
    }
    return done.length > 0
  }

  async function run(path: string, ids: string[], body: Record<string, unknown>, verb: { one: string; many: string }): Promise<boolean> {
    if (saving.value || ids.length === 0) return false
    saving.value = true
    const result: BulkResult = { done: [], failed: [] }
    try {
      for (let start = 0; start < ids.length; start += CHUNK_SIZE) {
        if (ids.length > CHUNK_SIZE) progress.value = { done: start, total: ids.length }
        const response = await apiFetch<{ data: BulkResult }>(path, { method: 'POST', body: { ids: ids.slice(start, start + CHUNK_SIZE), ...body } })
        result.done.push(...response.data.done)
        result.failed.push(...response.data.failed)
      }
      return report(result, verb)
    } catch (err) {
      // Les paquets déjà passés le sont pour de bon : le dire, plutôt que « impossible ».
      const message = (err as { message?: string })?.message
      toast.error(
        result.done.length > 0 ? `Interrompu : ${plural(result.done.length, verb.one, verb.many)} sur ${ids.length}` : 'Action impossible',
        message && message !== 'Failed to fetch' ? message : 'Réessayez dans un instant.'
      )
      return result.done.length > 0
    } finally {
      invalidateCachePattern(/^\/api\/(admin\/(reports|counters|stats)|reports)/)
      // Même après une erreur : un paquet interrompu a pu passer côté serveur.
      await onDone(result.done)
      progress.value = null
      saving.value = false
    }
  }

  const closeMany = (ids: string[], status: 'annule' | 'indesirable', comment: string) =>
    run('/api/reports/close', ids, { status, comment },
      status === 'annule' ? { one: 'signalement annulé', many: 'signalements annulés' } : { one: 'signalement classé indésirable', many: 'signalements classés indésirables' })

  const mergeMany = (ids: string[], targetId: string) =>
    run('/api/reports/merge', ids, { targetId }, { one: 'doublon fusionné', many: 'doublons fusionnés' })

  return { saving, progress, closeMany, mergeMany }
}
