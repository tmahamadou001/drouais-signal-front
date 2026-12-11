import { computed, ref, watch, type Ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import type { Report } from '@/types'

/** Ce qu'il faut savoir d'un signalement sélectionné, même quand sa page n'est plus à l'écran. */
export type SelectedReport = Pick<Report, 'id' | 'status' | 'category' | 'assignee_id'>

/** Miroir de `MAX_SELECTION` (server/src/routes/adminReports.ts). */
export const MAX_SELECTION = 200
/** Transmettre, fusionner, supprimer : le serveur n'en accepte pas plus d'un coup. */
export const MANUAL_LIMIT = 50

/**
 * La sélection du tableau : elle survit au changement de page, et s'étend à tous les résultats du filtre.
 *
 * « Tout » est une **liste figée** au moment du clic, pas une règle rejouée au moment d'agir : un signalement
 * arrivé entre-temps n'est jamais emporté par une décision prise sans lui. Changer un filtre la vide —
 * c'est l'écran qui appelle `clear()`.
 */
export function useReportSelection(options: {
  reports: Ref<Report[]>
  total: Ref<number>
  filterKey: Ref<string>
  /** Le périmètre réellement affiché : le serveur choisit le défaut, on ne le lui laisse pas choisir deux fois. */
  appliedScope: Ref<string>
}) {
  const { apiFetch } = useApi()
  const toast = useToast()

  const selectedIds = ref<string[]>([])
  const extended = ref(false)
  const extending = ref(false)
  const known = ref(new Map<string, SelectedReport>())
  let request = 0

  function remember(rows: SelectedReport[]) {
    for (const { id, status, category, assignee_id } of rows) known.value.set(id, { id, status, category, assignee_id })
  }
  // Profond : le temps réel et le panneau modifient une ligne sans remplacer la liste.
  watch(options.reports, remember, { immediate: true, deep: true })

  const selected = computed(() =>
    selectedIds.value.map((id) => known.value.get(id)).filter((report): report is SelectedReport => report !== undefined)
  )

  const pageSelected = computed(() => {
    const ids = new Set(selectedIds.value)
    return options.reports.value.length > 0 && options.reports.value.every((report) => ids.has(report.id))
  })

  /** Toute la page est cochée et il en reste ailleurs : c'est là qu'on propose le reste. */
  const canExtend = computed(() => !extended.value && pageSelected.value && options.total.value > selectedIds.value.length)
  const tooMany = computed(() => options.total.value > MAX_SELECTION)

  /** Les gestes qui se décident à la main : ni sur « tous les résultats », ni au-delà de cinquante. */
  const manualOnly = computed(() => !extended.value && selectedIds.value.length <= MANUAL_LIMIT)

  function clear() {
    request += 1
    extending.value = false
    selectedIds.value = []
  }

  function remove(ids: string[]) {
    const gone = new Set(ids)
    selectedIds.value = selectedIds.value.filter((id) => !gone.has(id))
  }

  // Vidée par n'importe quel chemin (Désélectionner, dernière ligne décochée, action terminée).
  watch(selectedIds, (ids) => { if (ids.length === 0) extended.value = false }, { flush: 'sync' })

  async function extend() {
    if (extending.value || tooMany.value) return
    const current = (request += 1)
    extending.value = true
    try {
      const params = new URLSearchParams(options.filterKey.value)
      params.set('scope', options.appliedScope.value)
      const { data } = await apiFetch<{ data: SelectedReport[] }>(`/api/admin/reports/selection?${params}`)
      // Les filtres ont changé pendant l'appel : cette réponse parle d'une autre liste.
      if (current !== request) return
      remember(data)
      selectedIds.value = data.map((report) => report.id)
      extended.value = data.length > 0
    } catch (err) {
      if (current === request) toast.error('Sélection impossible', (err as { message?: string })?.message ?? 'Réessayez dans un instant.')
    } finally {
      if (current === request) extending.value = false
    }
  }

  return { selectedIds, selected, extended, extending, canExtend, tooMany, manualOnly, clear, remove, extend }
}
