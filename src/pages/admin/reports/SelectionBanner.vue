<script setup lang="ts">
/**
 * « Les 15 de cette page sont sélectionnés — sélectionner les 128 résultats. »
 *
 * N'apparaît que quand il y a quelque chose à dire : toute la page est cochée et il en reste ailleurs, ou
 * la sélection couvre tout le filtre. Il rappelle alors les filtres : on agit sur des lignes qu'on ne voit pas.
 */
import { MANUAL_LIMIT, MAX_SELECTION } from '@/composables/useReportSelection'

defineProps<{
  count: number
  total: number
  canExtend: boolean
  tooMany: boolean
  extended: boolean
  extending: boolean
  /** Les filtres en vigueur, en mots. Vide : toute la commune. */
  filterLabel: string
}>()
defineEmits<{ extend: []; clear: [] }>()
</script>

<template>
  <div
    v-if="canExtend || extended" role="status" data-testid="selection-banner"
    class="flex min-h-10 flex-none flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-line bg-canvas px-[18px] py-2 text-xs leading-[1.4] text-ink"
  >
    <template v-if="extended">
      <span>
        <strong class="font-semibold tabular-nums">{{ count }} signalement{{ count > 1 ? 's' : '' }}</strong>
        sélectionné{{ count > 1 ? 's' : '' }} sur toutes les pages<template v-if="filterLabel"> : {{ filterLabel }}</template>.
        Transmettre, fusionner et supprimer se font sur {{ MANUAL_LIMIT }} signalements au plus, cochés à la main.
      </span>
      <button class="font-semibold text-brand-700 hover:underline" data-testid="selection-clear" @click="$emit('clear')">
        Annuler la sélection
      </button>
    </template>

    <template v-else>
      <span>Tous les signalements de cette page sont sélectionnés.</span>
      <span v-if="tooMany" class="text-muted" data-testid="selection-too-many">
        {{ total }} résultats : affinez les filtres pour tout sélectionner ({{ MAX_SELECTION }} au maximum).
      </span>
      <button
        v-else class="font-semibold text-brand-700 hover:underline disabled:opacity-50"
        :disabled="extending" data-testid="selection-extend" @click="$emit('extend')"
      >
        {{ extending ? 'Sélection en cours…' : `Sélectionner les ${total} résultats` }}
      </button>
    </template>
  </div>
</template>
