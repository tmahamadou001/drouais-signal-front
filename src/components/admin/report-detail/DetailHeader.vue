<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps<{
  reference: string
  createdAt: string
  hasPrevious: boolean
  hasNext: boolean
}>()

const emit = defineEmits<{ previous: []; next: []; close: [] }>()

const receivedAt = computed(() =>
  new Date(props.createdAt).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
)
</script>

<template>
  <!-- Not partitioned: it says which report this is, whatever the view. -->
  <header class="flex flex-none items-center gap-2.5 whitespace-nowrap border-b border-line px-[22px] py-[18px]">
    <div class="flex min-w-0 flex-1 flex-col gap-[3px]">
      <h2 class="text-base font-bold leading-[1.2] tracking-[-0.01em] text-brand-900">
        Détail du signalement
      </h2>
      <p class="truncate text-xs font-medium leading-none tabular-nums text-muted">
        {{ reference }} · reçu le {{ receivedAt }}
      </p>
    </div>

    <button
      class="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] border border-line transition-colors hover:bg-canvas disabled:opacity-40"
      :disabled="!hasPrevious"
      title="Signalement précédent"
      @click="emit('previous')"
    >
      <AppIcon name="ChevronUp" :size="17" :stroke-width="2" class="text-muted" />
    </button>
    <button
      class="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] border border-line transition-colors hover:bg-canvas disabled:opacity-40"
      :disabled="!hasNext"
      title="Signalement suivant"
      @click="emit('next')"
    >
      <AppIcon name="ChevronDown" :size="17" :stroke-width="2" class="text-muted" />
    </button>
    <button
      class="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] bg-status-pending-bg transition-colors hover:bg-line"
      title="Fermer"
      @click="emit('close')"
    >
      <AppIcon name="X" :size="18" :stroke-width="2" class="text-ink" />
    </button>
  </header>
</template>
