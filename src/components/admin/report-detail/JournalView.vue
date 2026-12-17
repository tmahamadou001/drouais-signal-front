<script setup lang="ts">
import type { StatusHistoryEntry } from '@/types'
import type { TeamEvent } from '@/types/team'
import ReportJournal from './ReportJournal.vue'
import JournalSkeleton from './JournalSkeleton.vue'

defineProps<{
  history: StatusHistoryEntry[]
  events: TeamEvent[]
  loading: boolean
}>()
</script>

<template>
  <JournalSkeleton v-if="loading" />
  <ReportJournal v-else :history="history" :events="events" />
  <p v-if="!loading && history.length === 0" class="text-[13px] leading-[1.5] text-muted">
    Aucun changement de statut pour l’instant. Chaque étape s’inscrira ici,
    avec son auteur et sa date — et le motif quand il y en a un.
  </p>
</template>
