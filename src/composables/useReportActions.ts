import { ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import { STATUS_PILLS } from '@/lib/reportStatus'
import type { BulkProgress } from '@/composables/useBulkLifecycle'
import type { Report, ReportStatus } from '@/types'

/**
 * Ce qu'un agent fait à un signalement : avancer, revenir, supprimer.
 *
 * Chaque geste dit ce qu'il a fait. Avant, une action réussie ne disait rien et
 * une action échouée écrivait dans la console : l'agent qui prenait trente
 * signalements en charge voyait la table se recharger et devait en déduire que
 * tout s'était bien passé — y compris quand ce n'était pas le cas.
 *
 * Les messages d'erreur du serveur sont repris tels quels quand il y en a un :
 * « Ce signalement est résolu » est une explication, « Une erreur est
 * survenue » n'en est pas une.
 */
export function useReportActions(options: {
  /** Recharger la table et les compteurs après une action. */
  refresh: () => Promise<void>
  /** Vider le cache de tout ce qu'une action fait bouger. */
  invalidate: () => void
}) {
  const { apiFetch, invalidateCache, invalidateCachePattern } = useApi()
  const toast = useToast()

  const actionLoading = ref(false)
  const deleteLoading = ref(false)
  /** Où en est une prise en charge groupée. `null` quand il n'y en a pas. */
  const bulkProgress = ref<BulkProgress | null>(null)

  function reason(err: unknown, fallback: string): string {
    const message = (err as { message?: string })?.message
    return message && message !== 'Failed to fetch' ? message : fallback
  }

  async function updateStatus(
    reportId: string,
    newStatus: ReportStatus,
    comment?: string
  ): Promise<boolean> {
    actionLoading.value = true
    try {
      await apiFetch(`/api/reports/${reportId}/status`, {
        method: 'PATCH',
        body: { status: newStatus, ...(comment ? { comment } : {}) },
      })

      invalidateCache(`/api/reports/${reportId}`)
      options.invalidate()
      await options.refresh()

      toast.success(`Statut mis à jour : ${STATUS_PILLS[newStatus].label}`)
      return true
    } catch (err) {
      toast.error('Changement de statut impossible', reason(err, 'Réessayez dans un instant.'))
      return false
    } finally {
      actionLoading.value = false
    }
  }

  /**
   * Se confier un signalement que personne n'a. Silencieux quand il l'est déjà, ou qu'on ne sait pas
   * qui on est : prendre en charge ne doit jamais **retirer** le signalement à quelqu'un.
   *
   * Sans `serviceId` : le service qu'il a déjà reste le sien. Lève l'erreur du serveur.
   */
  async function claim(report: Pick<Report, 'id' | 'assignee_id'>, meId: string | null): Promise<void> {
    if (!meId || report.assignee_id) return
    await apiFetch(`/api/reports/${report.id}/assign`, { method: 'POST', body: { assigneeId: meId } })
    invalidateCachePattern(/^\/api\/admin\/(reports|counters|workload)/)
  }

  /**
   * « Prendre en charge » : on le prend **et** on se le confie.
   *
   * Avant, le geste ne changeait que le statut : le signalement restait « À assigner » alors qu'il
   * était pris en charge, ce qui ne disait à personne qui s'en occupait. Même geste que « Je m'en occupe »
   * sur mobile, dans le même ordre — si le statut échoue, l'agent l'a au moins en main.
   */
  async function take(report: Pick<Report, 'id' | 'assignee_id'>, meId: string | null): Promise<boolean> {
    try {
      await claim(report, meId)
    } catch (err) {
      toast.error('Assignation impossible', reason(err, 'Réessayez dans un instant.'))
      return false
    }
    return updateStatus(report.id, 'pris_en_charge')
  }

  /**
   * Prendre en charge une sélection. Rend ce qui n'est plus à faire — pris, ou déjà plus loin.
   *
   * En série plutôt qu'en parallèle : l'endpoint de statut est atomique par
   * signalement, et trente requêtes simultanées font surtout tomber le rate
   * limiter. Les signalements qui ne sont pas à cette étape sont ignorés, pas
   * renvoyés en erreur. Un refus n'arrête pas la série ; une panne ou un plafond
   * de débit, si : tous les suivants échoueraient pareil.
   */
  async function bulkTakeCharge(
    selection: Pick<Report, 'id' | 'status' | 'assignee_id'>[], meId: string | null = null
  ): Promise<string[]> {
    const targets = selection.filter(({ status }) => status === 'en_attente' || status === 'transmis')
    const settled = selection.filter((report) => !targets.includes(report)).map(({ id }) => id)

    if (targets.length === 0) {
      toast.info('Rien à prendre en charge', 'Les signalements sélectionnés sont déjà en cours ou clos.')
      return settled
    }

    actionLoading.value = true
    let done = 0
    let failure: unknown = null
    for (const report of targets) {
      if (targets.length > 1) bulkProgress.value = { done, total: targets.length }
      try {
        await claim(report, meId)
        await apiFetch(`/api/reports/${report.id}/status`, {
          method: 'PATCH',
          body: { status: 'pris_en_charge' },
        })
        done += 1
        settled.push(report.id)
      } catch (err) {
        failure ??= err
        const status = (err as { status?: number })?.status
        if (status === undefined || status === 429 || status >= 500) break
      }
    }

    if (failure === null) {
      toast.success(`${done} signalement${done > 1 ? 's' : ''} pris en charge`)
    } else {
      // Ce qui est passé est passé : le dire évite de relancer toute la série.
      toast.error(
        done > 0 ? `${done} sur ${targets.length} pris en charge` : 'Prise en charge impossible',
        reason(failure, 'Réessayez dans un instant.')
      )
    }

    options.invalidate()
    try {
      await options.refresh()
    } finally {
      bulkProgress.value = null
      actionLoading.value = false
    }
    return settled
  }

  async function deleteReport(report: Report): Promise<boolean> {
    deleteLoading.value = true
    try {
      await apiFetch(`/api/reports/${report.id}`, { method: 'DELETE' })
      options.invalidate()
      await options.refresh()
      toast.success('Signalement supprimé', report.reference ?? undefined)
      return true
    } catch (err) {
      toast.error('Suppression impossible', reason(err, 'Réessayez dans un instant.'))
      return false
    } finally {
      deleteLoading.value = false
    }
  }

  async function deleteReports(ids: string[]): Promise<boolean> {
    if (ids.length === 0) return false
    deleteLoading.value = true
    try {
      await apiFetch('/api/reports', { method: 'DELETE', body: { ids } })
      options.invalidate()
      await options.refresh()
      toast.success(`${ids.length} signalement${ids.length > 1 ? 's' : ''} supprimé${ids.length > 1 ? 's' : ''}`)
      return true
    } catch (err) {
      toast.error('Suppression impossible', reason(err, 'Réessayez dans un instant.'))
      return false
    } finally {
      deleteLoading.value = false
    }
  }

  return { actionLoading, deleteLoading, bulkProgress, updateStatus, take, bulkTakeCharge, deleteReport, deleteReports }
}
