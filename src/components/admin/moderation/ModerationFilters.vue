<script lang="ts">
/** Les noms sont ceux des paramètres de l'API. Les dates : `AAAA-MM-JJ`, jours compris. */
export interface ModerationFilter { tenant: string; from: string; to: string }
export const NO_FILTERS: ModerationFilter = { tenant: '', from: '', to: '' }
</script>

<script setup lang="ts">
/** Retrouver un signalement dans la file : sa commune, et quand il est arrivé. */
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import FilterSelect from '@/components/admin/FilterSelect.vue'

const props = defineProps<{ modelValue: ModerationFilter; communes: { slug: string; name: string }[] }>()
const emit = defineEmits<{ 'update:modelValue': [filters: ModerationFilter] }>()

const options = computed(() => [
  { value: '', label: 'Toutes les communes' },
  ...props.communes.map((commune) => ({ value: commune.slug, label: commune.name })),
])
const active = computed(() => Object.values(props.modelValue).some(Boolean))
const set = (patch: Partial<ModerationFilter>) => emit('update:modelValue', { ...props.modelValue, ...patch })
const value = (event: Event) => (event.target as HTMLInputElement).value
const dateInput = 'bg-transparent text-[13px] tabular-nums text-ink outline-none'
</script>

<template>
  <div class="flex flex-none flex-wrap items-center gap-2.5">
    <FilterSelect
      :model-value="modelValue.tenant" :options="options" icon="Building2" align="left"
      data-testid="filter-commune" @update:model-value="set({ tenant: String($event) })"
    />

    <div class="flex h-[38px] flex-none items-center gap-2 rounded-[10px] border border-line bg-white px-3">
      <AppIcon name="Calendar" :size="15" :stroke-width="1.75" class="flex-none text-muted" />
      <input
        type="date" aria-label="Du" data-testid="filter-from" :class="dateInput"
        :value="modelValue.from" :max="modelValue.to || undefined" @change="set({ from: value($event) })"
      >
      <span class="text-[13px] text-faint">–</span>
      <input
        type="date" aria-label="Au" data-testid="filter-to" :class="dateInput"
        :value="modelValue.to" :min="modelValue.from || undefined" @change="set({ to: value($event) })"
      >
    </div>

    <button
      v-if="active" type="button" data-testid="reset-filters"
      class="flex flex-none items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold leading-none text-brand-700 hover:underline"
      @click="emit('update:modelValue', { ...NO_FILTERS })"
    >
      <AppIcon name="RotateCcw" :size="15" :stroke-width="2" /> Réinitialiser
    </button>
  </div>
</template>
