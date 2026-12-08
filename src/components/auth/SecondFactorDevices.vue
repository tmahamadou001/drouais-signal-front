<script setup lang="ts">
/** Les appareils enregistrés. Retirer demande une confirmation sur la même ligne. */
import { ref } from 'vue'
import type { MfaStatus } from '@/lib/authApi'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{ factors: MfaStatus['factors']; canRemoveLast: boolean }>()
const emit = defineEmits<{ remove: [factorId: string] }>()

const confirming = ref<string | null>(null)

function confirm(factorId: string) {
  confirming.value = null
  emit('remove', factorId)
}
</script>

<template>
  <ul class="flex flex-col gap-2">
    <li
      v-for="factor in factors"
      :key="factor.id"
      class="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3"
    >
      <AppIcon name="Smartphone" :size="18" class="flex-none text-brand-700" />
      <span class="min-w-0 flex-1 truncate text-sm font-medium text-ink">{{ factor.name }}</span>

      <template v-if="confirming === factor.id">
        <button type="button" class="text-xs font-semibold text-red-700" data-testid="confirm-remove" @click="confirm(factor.id)">
          Confirmer le retrait
        </button>
        <button type="button" class="text-xs font-semibold text-muted" @click="confirming = null">Annuler</button>
      </template>
      <button
        v-else-if="canRemoveLast || factors.length > 1"
        type="button"
        class="text-xs font-semibold text-brand-700"
        data-testid="remove-device"
        @click="confirming = factor.id"
      >
        Retirer
      </button>
    </li>
  </ul>
</template>
