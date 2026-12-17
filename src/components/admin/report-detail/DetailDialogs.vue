<script setup lang="ts">
/** The panel's dialogs: assign, transmit, photo full size. */
import type { Report } from '@/types'
import type { TeamView } from '@/types/team'
import PhotoLightbox from '@/components/PhotoLightbox.vue'
import TransmitDialog from '@/components/admin/TransmitDialog.vue'
import AssignDialog from './AssignDialog.vue'

defineProps<{
  report: Report
  team: TeamView | null
  isAdmin: boolean
  categoryLabel: string
  configuredRecipients: string[]
  assignOpen: boolean
  transmitOpen: boolean
  lightboxUrl: string | null
}>()

const emit = defineEmits<{
  closeAssign: []
  assigned: []
  closeTransmit: []
  transmitted: []
  closeLightbox: []
}>()
</script>

<template>
  <AssignDialog
    :open="assignOpen"
    :report-id="report.id"
    :category-label="categoryLabel"
    :team="team"
    :is-admin="isAdmin"
    @close="emit('closeAssign')"
    @assigned="emit('assigned')"
  />

  <TransmitDialog
    :open="transmitOpen"
    :report-ids="[report.id]"
    :category-label="categoryLabel"
    :configured="configuredRecipients"
    @close="emit('closeTransmit')"
    @transmitted="emit('transmitted')"
  />

  <PhotoLightbox
    :open="lightboxUrl !== null"
    :image-url="lightboxUrl ?? ''"
    :alt="report.title"
    @close="emit('closeLightbox')"
  />
</template>
