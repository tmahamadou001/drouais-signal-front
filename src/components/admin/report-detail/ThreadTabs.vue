<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

export type ThreadKind = 'citizen' | 'internal'

defineProps<{ active: ThreadKind; internalCount: number }>()
const emit = defineEmits<{ select: [thread: ThreadKind] }>()

const options = [['citizen', 'Habitant'], ['internal', 'Interne']] as const
</script>

<template>
  <div class="flex flex-none gap-1.5 rounded-[10px] bg-canvas p-1" role="tablist" aria-label="Fil de discussion">
    <button
      v-for="option in options" :key="option[0]"
      role="tab" :aria-selected="active === option[0]"
      class="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors"
      :class="active === option[0] ? 'bg-white text-brand-900 shadow-sm' : 'text-muted hover:text-ink'"
      :data-testid="`thread-${option[0]}`"
      @click="emit('select', option[0])"
    >
      <AppIcon :name="option[0] === 'internal' ? 'Lock' : 'MessageSquare'" :size="13" :stroke-width="1.9" />
      {{ option[1] }}
      <span v-if="option[0] === 'internal' && internalCount > 0" class="text-[11px] tabular-nums text-muted">
        {{ internalCount }}
      </span>
    </button>
  </div>
</template>
