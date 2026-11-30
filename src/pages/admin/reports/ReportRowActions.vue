<script setup lang="ts">
/**
 * Les gestes d'une ligne, **tous** dans un seul menu « ⋯ » : la faire avancer, la fusionner,
 * l'annuler, la classer indésirable, la supprimer.
 *
 * Quatre boutons côte à côte mangeaient 112 px de la table, pris sur le titre — la seule donnée
 * qu'on ne peut pas reconstituer de tête. Un seul bouton en laisse 56. Un signalement résolu
 * n'a plus d'étape suivante ni de tri (on le rouvre depuis sa fiche) : son menu ne propose que
 * la suppression, et il n'existe pas du tout pour qui ne peut rien y faire.
 */
import { computed, nextTick, ref } from 'vue'
import type { Report, ReportStatus } from '@/types'
import AppIcon from '@/components/AppIcon.vue'
import { nextStatus, isClosed } from '@/lib/reportStatus'
import { useDismiss } from '@/composables/useDismiss'

const props = defineProps<{
  report: Report
  loading: boolean
  /** La suppression engage la commune : elle reste à l'administrateur. */
  canDelete: boolean
}>()

const emit = defineEmits<{ advance: [status: ReportStatus]; remove: []; lifecycle: ['annule' | 'indesirable' | 'merge'] }>()

const next = computed(() => nextStatus(props.report.status))
const canTriage = computed(() => !isClosed(props.report.status))
const hasMenu = computed(() => Boolean(next.value) || canTriage.value || props.canDelete)

/**
 * Le menu est rendu dans `body`, positionné sur le bouton : la table défile et rogne ses
 * débordements, et un menu posé dans la cellule disparaissait sous la dernière ligne. Il
 * s'ouvre vers le haut quand il n'y a pas la place dessous.
 */
const open = ref(false)
const anchor = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const position = ref({ top: 0, right: 0 })
useDismiss(anchor, () => { open.value = false })

async function toggle() {
  open.value = !open.value
  if (!open.value) return
  await nextTick()
  const rect = anchor.value?.getBoundingClientRect()
  if (!rect) return
  const height = menu.value?.offsetHeight ?? 200
  const below = rect.bottom + 6
  position.value = {
    top: below + height > window.innerHeight - 8 ? Math.max(8, rect.top - 6 - height) : below,
    right: window.innerWidth - rect.right,
  }
}

function choose(action: () => void) {
  open.value = false
  action()
}
</script>

<template>
  <div class="flex items-center justify-end" @click.stop>
    <div v-if="hasMenu" ref="anchor" class="flex-none">
      <button
        class="flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-line bg-white transition-colors hover:bg-canvas disabled:opacity-50"
        :disabled="loading" title="Actions" aria-label="Actions" aria-haspopup="menu" :aria-expanded="open" data-testid="row-more"
        @click="toggle"
      >
        <AppIcon name="Ellipsis" :size="15" :stroke-width="1.75" class="text-muted" />
      </button>
      <Teleport to="body">
        <div
          v-if="open" ref="menu" role="menu" class="font-ui fixed z-[70] flex w-[220px] flex-col rounded-xl border border-line bg-white py-1 shadow-ds-lg"
          :style="{ top: `${position.top}px`, right: `${position.right}px` }" data-testid="row-menu"
        >
          <button
            v-if="next" role="menuitem" class="flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-semibold text-brand-700 hover:bg-canvas"
            data-testid="row-advance" @click="choose(() => emit('advance', next!))"
          >
            <AppIcon :name="next === 'resolu' ? 'CircleCheck' : 'Wrench'" :size="14" :stroke-width="1.75" />
            {{ next === 'resolu' ? 'Marquer résolu' : 'Prendre en charge' }}
          </button>

          <template v-if="canTriage">
            <div v-if="next" class="my-1 h-px bg-line" />
            <button role="menuitem" class="flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-canvas" data-testid="row-merge" @click="choose(() => emit('lifecycle', 'merge'))">
              <AppIcon name="GitMerge" :size="14" :stroke-width="1.75" class="text-muted" /> Fusionner avec un autre…
            </button>
            <button role="menuitem" class="flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-canvas" data-testid="row-annule" @click="choose(() => emit('lifecycle', 'annule'))">
              <AppIcon name="CircleX" :size="14" :stroke-width="1.75" class="text-muted" /> Annuler
            </button>
            <button role="menuitem" class="flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-canvas" data-testid="row-indesirable" @click="choose(() => emit('lifecycle', 'indesirable'))">
              <AppIcon name="ShieldAlert" :size="14" :stroke-width="1.75" class="text-muted" /> Classer indésirable
            </button>
          </template>

          <!-- Rouge, et séparée : une suppression est irréversible, et la couleur est ce qui fait
               hésiter une demi-seconde avant de cliquer. -->
          <template v-if="canDelete">
            <div v-if="next || canTriage" class="my-1 h-px bg-line" />
            <button role="menuitem" class="flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-semibold text-status-danger hover:bg-status-danger-bg" data-testid="row-delete" @click="choose(() => emit('remove'))">
              <AppIcon name="Trash2" :size="14" :stroke-width="1.75" /> Supprimer
            </button>
          </template>
        </div>
      </Teleport>
    </div>
  </div>
</template>
