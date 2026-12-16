<script setup lang="ts">
/**
 * The report's journal: who moved the status, when and why, plus team and public-update events.
 * The trail says where it stands; the journal says who decided. Every entry has the same card form.
 */
import { computed } from 'vue'
import type { StatusHistoryEntry } from '@/types'
import type { TeamEvent } from '@/types/team'
import AppIcon from '@/components/AppIcon.vue'
import { statusPill } from '@/lib/reportStatus'

const props = withDefaults(defineProps<{
  history: StatusHistoryEntry[]
  /** Organisation events: who assigned the report to whom. */
  events?: TeamEvent[]
}>(), { events: () => [] })

type Row =
  | { kind: 'status'; at: string; entry: StatusHistoryEntry }
  | { kind: 'team'; at: string; event: TeamEvent }

/** Status changes and organisation events in one thread, most recent first. */
const entries = computed<Row[]>(() =>
  [
    ...props.history.map((entry): Row => ({ kind: 'status', at: entry.changed_at, entry })),
    ...props.events.map((event): Row => ({ kind: 'team', at: event.createdAt, event })),
  ]
    .map((row, index) => ({ row, index }))
    // Same timestamp: later in received order comes first, independent of timestamp precision.
    .sort((a, b) => Date.parse(b.row.at) - Date.parse(a.row.at) || b.index - a.index)
    .map(({ row }) => row)
)

/** What an organisation event says, in the history's voice. */
const TEAM_ICONS: Record<string, string> = { auto_routed: 'Route', planned: 'CalendarClock', unplanned: 'CalendarX', reopened: 'RotateCcw', merged: 'GitMerge', merged_into: 'GitMerge', category_changed: 'Tag', transmitted: 'Send', public_update: 'Megaphone', public_update_edited: 'Megaphone', public_update_retracted: 'Megaphone' }
const teamIcon = (kind: string) => TEAM_ICONS[kind] ?? 'UserCheck'

function formatDay(value?: string | null): string {
  if (!value) return 'une date à venir'
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
}

function teamLabel(event: TeamEvent): string {
  const who = event.actorName ?? 'Un collègue'
  switch (event.kind) {
    case 'auto_routed':
      return `Aiguillé automatiquement vers ${event.assigneeName ?? (event.serviceName ? `le service ${event.serviceName}` : 'son responsable')}`
    case 'assigned':
      return `${who} a confié le signalement à ${event.assigneeName ?? 'un collègue'}`
    case 'unassigned':
      return `${who} a retiré l’assignation`
    case 'service_changed':
      return event.serviceName ? `${who} l’a rattaché au service ${event.serviceName}` : `${who} l’a détaché de son service`
    case 'planned':
      return `${who} a prévu l’intervention le ${formatDay(event.plannedFor)}${event.note ? ` — ${event.note}` : ''}`
    case 'unplanned':
      return `${who} a retiré la date d’intervention`
    case 'merged':
      return `${who} a fusionné le doublon ${event.detail ?? ''}`.trim()
    case 'merged_into':
      return `${who} a fusionné ce signalement dans ${event.detail ?? 'un autre'}`
    case 'category_changed':
      return `${who} a corrigé la catégorie (${event.detail ?? ''})`
    case 'transmitted':
      return `${who} a transmis de nouveau à ${event.detail ?? 'un intervenant extérieur'}`
    case 'public_update':
      return `${who} a publié une information : « ${event.detail ?? ''} »`
    case 'public_update_edited':
      return `${who} a corrigé une information : « ${event.detail ?? ''} »`
    case 'public_update_retracted':
      return `${who} a retiré une information publique`
    case 'reopened':
      return `${who} a rouvert le signalement${event.note ? ` — ${event.note}` : ''}`
  }
}

/** The deposit: the only row where `old_status` equals `new_status` (migration 017), with no author. */
function isCreation(entry: StatusHistoryEntry): boolean {
  return !entry.agent_id && entry.old_status === entry.new_status
}

/** Service name, taken from the prefix `routes/serviceHandoff.ts` wrote. */
function serviceName(comment: string | null): string | null {
  if (!comment) return null

  const viaLink = comment.match(/^Via le lien de transmission \((.+)\)$/)
  if (viaLink) return viaLink[1]

  const prefixed = comment.match(/^([^:]{1,60}) : /)
  return prefixed ? prefixed[1].trim() : null
}

function actor(entry: StatusHistoryEntry): { label: string; icon: string } {
  if (entry.agent_id) return { label: entry.agent_name || 'Agent', icon: 'User' }
  if (isCreation(entry)) return { label: 'Dépôt du signalement', icon: 'Inbox' }

  if (entry.comment?.startsWith('Transmis automatiquement')) {
    return { label: 'Transmission automatique', icon: 'Bot' }
  }

  // The author closes or reopens their own report (migration 050); without an agent these looked external.
  if (entry.comment?.startsWith('Auteur — ')) return { label: 'Auteur du signalement', icon: 'User' }
  if (entry.comment?.startsWith('Habitants — ')) return { label: 'Habitants', icon: 'Users' }

  return { label: serviceName(entry.comment) ?? 'Intervenant extérieur', icon: 'Truck' }
}

/** What remains to read once the author is shown: the prefix and "Via le lien de transmission (X)" go. */
function body(entry: StatusHistoryEntry): string | null {
  const comment = entry.comment?.trim()
  if (!comment) return null

  if (/^Via le lien de transmission \(.+\)$/.test(comment)) return null

  const own = !entry.agent_id && comment.match(/^(?:Auteur|Habitants) — (.+)$/)
  if (own) return own[1]

  const prefix = !entry.agent_id && serviceName(comment)
  return prefix ? comment.slice(comment.indexOf(' : ') + 3).trim() || null : comment
}

const when = (value: string) =>
  new Date(value).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  }).replace(', ', ' · ')
</script>

<template>
  <section v-if="entries.length > 0" class="flex flex-none flex-col gap-2.5" data-testid="journal">
    <span class="whitespace-nowrap text-[11px] font-semibold leading-none tracking-[0.08em] text-muted">
      JOURNAL DU TRAITEMENT
    </span>

    <div class="flex flex-col gap-2">
      <!-- Alignment follows content: top-aligned with a reason below, centred on a one-line entry. -->
      <template v-for="row in entries" :key="row.kind === 'status' ? row.entry.id : `team-${row.event.id}`">
      <article
        v-if="row.kind === 'team'"
        class="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-3"
        data-testid="journal-team-event"
      >
        <div class="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-canvas">
          <AppIcon :name="teamIcon(row.event.kind)" :size="14" :stroke-width="1.75" class="text-muted" />
        </div>
        <p class="min-w-0 flex-1 text-[13px] leading-[1.4] text-ink">{{ teamLabel(row.event) }}</p>
        <span class="whitespace-nowrap text-[11px] font-medium leading-none tabular-nums text-faint">{{ when(row.at) }}</span>
      </article>

      <article
        v-else
        class="flex gap-2.5 rounded-xl border border-line bg-white px-3.5 py-3"
        :class="body(row.entry) ? 'items-start' : 'items-center'"
      >
        <div class="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-canvas">
          <AppIcon :name="actor(row.entry).icon" :size="14" :stroke-width="1.75" class="text-muted" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span class="text-xs font-bold leading-none text-brand-900">{{ actor(row.entry).label }}</span>
            <span class="text-[11px] font-medium leading-none text-muted">
              → {{ statusPill(row.entry.new_status).label }}
            </span>
            <span class="ml-auto whitespace-nowrap text-[11px] font-medium leading-none tabular-nums text-faint">
              {{ when(row.entry.changed_at) }}
            </span>
          </div>
          <p v-if="body(row.entry)" class="mt-1.5 text-[13px] leading-[1.5] text-ink">
            {{ body(row.entry) }}
          </p>
        </div>
      </article>
      </template>
    </div>
  </section>
</template>
