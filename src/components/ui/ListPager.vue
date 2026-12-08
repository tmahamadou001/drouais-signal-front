<script setup lang="ts">
/** Le pied de pagination d'une liste qui n'est pas un tableau (`DataTable` a le sien). */
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{ page: number; pageSize: number; total: number; itemLabel: string; busy?: boolean }>()
const emit = defineEmits<{ change: [page: number] }>()

const totalPages = computed(() => Math.max(Math.ceil(props.total / props.pageSize), 1))
const first = computed(() => (props.page - 1) * props.pageSize + 1)
const last = computed(() => Math.min(props.page * props.pageSize, props.total))
</script>

<template>
  <nav class="flex flex-none items-center justify-between border-t border-line bg-white px-7 py-3" aria-label="Pagination">
    <span class="text-xs font-medium tabular-nums text-muted">
      {{ first }} – {{ last }} sur {{ total }} {{ itemLabel }}
    </span>
    <div class="flex items-center gap-2">
      <span class="text-xs font-medium tabular-nums text-muted">Page {{ page }} / {{ totalPages }}</span>
      <button
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-brand-900 disabled:text-neutral-300"
        aria-label="Page précédente"
        :disabled="busy || page <= 1"
        @click="emit('change', page - 1)"
      >
        <AppIcon name="ChevronLeft" :size="16" />
      </button>
      <button
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-brand-900 disabled:text-neutral-300"
        aria-label="Page suivante"
        :disabled="busy || page >= totalPages"
        @click="emit('change', page + 1)"
      >
        <AppIcon name="ChevronRight" :size="16" />
      </button>
    </div>
  </nav>
</template>
