<script setup lang="ts">
/**
 * The Fiche view: what the report is and where it stands. The only view that never grows.
 * Identity in two columns (thumbnail, state, title, facts), then full width: trail, town hall updates,
 * description, map. The map comes last: the address is already in the facts.
 */
import type { Report, StatusHistoryEntry } from '@/types'
import ReportHeadline from '@/components/admin/report-detail/ReportHeadline.vue'
import ReportPhoto from '@/components/admin/report-detail/ReportPhoto.vue'
import ReportFacts from '@/components/admin/report-detail/ReportFacts.vue'
import ReportLocation from '@/components/admin/report-detail/ReportLocation.vue'
import ReportStatusTrail from '@/components/admin/report-detail/ReportStatusTrail.vue'

defineProps<{
  report: Report
  history: StatusHistoryEntry[]
  categoryLabel: string
  slaHours: number
  deadline: Date | null
  overdue: boolean
  overdueDays: number
  contact: { channel: 'account' | 'email' | 'none'; reachable: boolean } | null
  unreachable: boolean
}>()

const emit = defineEmits<{ zoom: [url: string] }>()
</script>

<template>
  <div class="flex flex-col gap-5">
    <!-- Identity: the thumbnail, then state, title and facts. -->
    <div class="flex gap-4">
      <ReportPhoto
        :photo-url="report.photo_url"
        :alt="report.title"
        @zoom="emit('zoom', $event)"
      />

      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <ReportHeadline :report="report" :overdue="overdue" :overdue-days="overdueDays" />

        <ReportFacts
          :category-slug="report.category"
          :category-label="categoryLabel"
          :address="report.address_approx"
          :sla-hours="slaHours"
          :deadline="deadline"
          :overdue="overdue"
          :vote-count="report.vote_count || 0"
          :contact="contact"
        />
      </div>
    </div>

    <ReportStatusTrail :report="report" :history="history" :overdue="overdue" />

    <!-- What the town hall tells everyone sits right under where the report stands. -->
    <slot name="after-trail" />

    <div class="flex flex-col gap-[7px]">
      <span class="whitespace-nowrap text-[11px] font-semibold leading-none tracking-[0.08em] text-muted">
        DESCRIPTION DE L’HABITANT
      </span>
      <p v-if="report.description" class="text-sm leading-[1.55] text-ink">
        {{ report.description }}
      </p>
      <p v-else class="text-sm leading-[1.55] text-faint">
        Aucune description — la photo et la position font le signalement.
      </p>
    </div>

    <div class="flex flex-col gap-[7px]">
      <span class="whitespace-nowrap text-[11px] font-semibold leading-none tracking-[0.08em] text-muted">
        LOCALISATION
      </span>
      <ReportLocation
        :lat="report.lat"
        :lng="report.lng"
        :category="report.category"
        :address="report.address_approx"
      />
    </div>
  </div>
</template>
