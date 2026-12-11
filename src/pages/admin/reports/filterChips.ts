import { PERIODS } from '@/composables/useReportsList'
import { STATUS_PILLS } from '@/lib/reportStatus'
import type { ReportStatus } from '@/types'
import type { ActiveChip } from './ActiveFilterChips.vue'

const SOURCE_LABELS = { citizen: 'Habitants', agent: 'Saisis par la mairie' } as const
const REPLY_LABELS: Record<string, string> = { received: 'Réponse reçue', waiting: 'Précision demandée' }

export interface ActiveFilters {
  status: ReportStatus | ''
  category: string
  days: number
  overdueOnly: boolean
  reply: string
  source: '' | 'citizen' | 'agent'
  categories: { slug: string; label: string }[]
}

/** Les filtres en vigueur, en mots : les pastilles de la barre et le bandeau de sélection disent la même chose. */
export function activeChips(filters: ActiveFilters): ActiveChip[] {
  const list: ActiveChip[] = []
  if (filters.category) list.push({ key: 'category', label: filters.categories.find((c) => c.slug === filters.category)?.label ?? filters.category })
  if (filters.days > 0) list.push({ key: 'days', label: PERIODS.find((p) => p.days === filters.days)?.label ?? `${filters.days} j` })
  if (filters.source) list.push({ key: 'source', label: SOURCE_LABELS[filters.source] })
  if (filters.reply) list.push({ key: 'reply', label: REPLY_LABELS[filters.reply] ?? filters.reply })
  if (filters.overdueOnly) list.push({ key: 'overdue', label: 'En retard' })
  if (filters.status) list.push({ key: 'status', label: STATUS_PILLS[filters.status].label })
  return list
}
