<script setup lang="ts">
/**
 * First column: what to know about a row without opening it. Title, then only what calls for a decision
 * or context (overdue, replies, public updates, unread, typed by the town hall, AI). Address below.
 */
import type { Report } from '@/types'
import AppIcon from '@/components/AppIcon.vue'
import CategoryGlyph from '@/components/admin/CategoryGlyph.vue'

defineProps<{
  report: Report
  categoryLabel: string
  overdue: boolean
  unread: number
}>()
</script>

<template>
  <div class="flex min-w-0 items-center gap-[11px]">
    <CategoryGlyph :category="report.category" :label="categoryLabel" />
    <div class="min-w-0">
      <div class="flex items-center gap-[7px]">
        <span class="truncate text-sm font-semibold leading-[1.3] text-ink">{{ report.title }}</span>
        <span
          v-if="overdue"
          class="flex-none rounded-md bg-status-danger-bg px-1.5 py-[3px] text-[11px] font-semibold leading-none text-status-danger"
        >
          En retard
        </span>
        <span
          v-if="report.reply_received_at"
          class="flex-none rounded-md bg-status-done-bg px-1.5 py-[3px] text-[11px] font-semibold leading-none text-status-done-fg"
          data-testid="reply-received"
        >
          Réponse reçue
        </span>
        <span
          v-else-if="report.clarification_requested_at"
          class="flex-none rounded-md bg-status-progress-bg px-1.5 py-[3px] text-[11px] font-semibold leading-none text-status-progress-fg"
          data-testid="awaiting-clarification"
        >
          Précision demandée
        </span>
        <span
          v-if="report.public_update_count"
          class="flex flex-none items-center gap-1 rounded-md bg-brand-50 px-1.5 py-[3px] text-[11px] font-semibold leading-none text-brand-700"
          :title="`${report.public_update_count} information(s) publique(s)`"
          data-testid="public-update-count"
        >
          <AppIcon name="Megaphone" :size="11" />
          {{ report.public_update_count }}
        </span>
        <span
          v-if="unread"
          class="flex flex-none items-center gap-1 rounded-md bg-brand-700 px-1.5 py-[3px] text-[11px] font-semibold leading-none text-white"
          title="Nouveaux messages"
        >
          <AppIcon name="MessageCircle" :size="11" />
          {{ unread }}
        </span>
        <!-- Typed in by the commune: otherwise the agent opens it to learn why they cannot write to the resident. -->
        <span
          v-if="report.source === 'agent'"
          class="flex flex-none items-center gap-1 rounded-md bg-canvas px-1.5 py-[3px] text-[11px] font-semibold leading-none text-muted"
          title="Saisi depuis le back-office"
        >
          <AppIcon name="Landmark" :size="11" />
          Mairie
        </span>
        <span
          v-if="report.ai_assisted"
          class="flex-none rounded-md bg-brand-50 px-1.5 py-[3px] text-[11px] font-semibold leading-none text-brand-700"
          title="Catégorisé par l’IA"
        >
          IA
        </span>
      </div>
      <div class="truncate text-xs leading-[1.3] text-muted">
        {{ report.address_approx || '—' }}
      </div>
    </div>
  </div>
</template>
