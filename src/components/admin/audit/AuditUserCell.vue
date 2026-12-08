<script setup lang="ts">
/** Qui a agi — et, quand c'est un super-administrateur chez une commune, que c'était une intervention. */
import { computed } from 'vue'

const props = defineProps<{ email: string | null; role: string | null; tenantSlug: string | null }>()

const intervention = computed(() => props.role === 'super_admin' && Boolean(props.tenantSlug))
</script>

<template>
  <div class="min-w-0">
    <div class="truncate text-[13px] font-semibold leading-[1.3] text-ink">{{ email || 'Anonyme' }}</div>
    <div class="truncate text-[11px] font-medium leading-[1.3] text-muted">
      <span v-if="intervention" class="rounded bg-amber-100 px-1.5 font-semibold text-amber-900">
        Intervention super admin
      </span>
      <template v-else>{{ role || '—' }}</template>
    </div>
  </div>
</template>
