import { ref, computed, type Ref } from 'vue'
import type { Report, StatusHistoryEntry } from '@/types'
import type { TeamView } from '@/types/team'
import type { PublicUpdate } from '@/types/publicUpdate'
import { useApi } from '@/composables/useApi'
import { useTenantCategories } from '@/composables/useTenantCategories'

export type ReportContact = { channel: 'account' | 'email' | 'none'; reachable: boolean }

/**
 * What `GET /api/reports/:id` says about the open report, plus its deadline. The list copy shows first;
 * the detail corrects it on arrival. `currentId` guards against a response landing after a switch.
 */
export function useReportDetail(
  listReport: Ref<Report | null>,
  onRefreshed: (report: Report) => void
) {
  const { apiFetch } = useApi()
  const { getCategorySla, isOverdue } = useTenantCategories()

  const detail = ref<Report | null>(null)
  const report = computed(() => detail.value ?? listReport.value)

  const history = ref<StatusHistoryEntry[]>([])
  /** Assignment and organisation events: returned to the team only. */
  const team = ref<TeamView | null>(null)
  const publicUpdates = ref<PublicUpdate[]>([])
  /** True only during a first load: a refresh must not flash the journal skeleton. */
  const historyLoading = ref(false)
  const contact = ref<ReportContact | null>(null)

  /** True only when the server answered "no". */
  const citizenUnreachable = computed(() => contact.value?.reachable === false)
  /** A report typed in by the commune has nobody on the other side. */
  const noCitizen = computed(() => report.value?.source === 'agent')

  const slaHours = computed(() => (report.value ? getCategorySla(report.value.category) : 0))
  const deadline = computed(() =>
    report.value ? new Date(Date.parse(report.value.created_at) + slaHours.value * 3600_000) : null
  )
  const overdue = computed(() => (report.value ? isOverdue(report.value) : false))
  /** Whole days past the deadline, at least one. */
  const overdueDays = computed(() => {
    if (!deadline.value || !overdue.value) return 0
    return Math.max(1, Math.floor((Date.now() - deadline.value.getTime()) / 86_400_000))
  })

  /** `reset` empties the previous report's data only when opening another one, so a refresh does not flicker. */
  async function loadDetail(id: string, { reset = true } = {}) {
    if (reset) {
      detail.value = null
      history.value = []
      team.value = null
      publicUpdates.value = []
      contact.value = null
      historyLoading.value = true
    }

    try {
      const data = await apiFetch<{
        report: Report
        history: StatusHistoryEntry[]
        contact: ReportContact
        team?: TeamView
        public_updates?: PublicUpdate[]
      }>(`/api/reports/${id}`)

      if (listReport.value?.id !== id) return

      detail.value = data.report ?? null
      history.value = data.history ?? []
      contact.value = data.contact ?? null
      team.value = data.team ?? null
      publicUpdates.value = data.public_updates ?? []

      if (data.report) onRefreshed(data.report)
    } catch {
      // Shown without dates and contact warning: less information, never false.
    } finally {
      if (listReport.value?.id === id) historyLoading.value = false
    }
  }

  return {
    report, history, team, publicUpdates, historyLoading, contact,
    citizenUnreachable, noCitizen, slaHours, deadline, overdue, overdueDays, loadDetail,
  }
}
