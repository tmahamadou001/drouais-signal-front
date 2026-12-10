<script setup lang="ts">
/**
 * Se protéger des envois abusifs : combien de signalements par jour et par personne, et qui est bloqué.
 *
 * L'auteur n'est jamais nommé — il a souvent signalé sans compte, et la commune n'a pas à savoir
 * qui il est pour l'arrêter. On le désigne par le signalement qui a conduit à le bloquer.
 */
import { computed, onMounted, ref } from 'vue'
import type { BlockedAuthor } from '@/types/team'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { useAbuse } from '@/composables/useAbuse'

const MIN = 1
const MAX = 50

const abuse = useAbuse()
const loading = ref(true)
const failed = ref(false)
const saved = ref(0)
const limit = ref<number | ''>('')
const blocked = ref<BlockedAuthor[]>([])

const valid = computed(() => Number.isInteger(limit.value) && Number(limit.value) >= MIN && Number(limit.value) <= MAX)

async function load() {
  loading.value = true
  failed.value = false
  try {
    const data = await abuse.load()
    saved.value = data.dailyLimit
    limit.value = data.dailyLimit
    blocked.value = data.blocked
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

async function onSave() {
  const next = Number(limit.value)
  if (valid.value && (await abuse.saveLimit(next))) saved.value = next
}

async function onUnblock(id: string) {
  if (await abuse.removeBlock(id)) blocked.value = blocked.value.filter((entry) => entry.id !== id)
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })

onMounted(load)
</script>

<template>
  <div class="min-h-0 xl:flex-1 xl:overflow-y-auto" data-testid="abuse-settings">
    <div class="flex items-start gap-3.5 border-b border-line p-[18px]">
      <div class="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-[10px] bg-brand-50">
        <AppIcon name="ShieldAlert" :size="19" :stroke-width="1.75" class="text-brand-700" />
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-[5px]">
        <div class="text-base font-semibold leading-[1.2] text-brand-900">Envois abusifs</div>
        <p class="max-w-[720px] text-[13px] leading-[1.5] text-muted">
          Limitez ce qu’une même personne peut envoyer dans la journée, et retrouvez celles que vous avez bloquées.
          Ces réglages ne concernent que votre commune, et pas les signalements saisis par vos agents.
        </p>
      </div>
    </div>

    <div v-if="loading" class="flex flex-col gap-3 p-[18px]">
      <AppSkeleton class="h-11 w-64 rounded-[10px]" />
      <AppSkeleton class="h-14 rounded-[10px]" />
    </div>

    <div v-else-if="failed" class="flex items-center gap-3 p-[18px] text-[13px] text-muted" role="alert">
      Ces réglages n’ont pas pu être chargés.
      <button class="font-semibold text-brand-700 hover:underline" @click="load">Réessayer</button>
    </div>

    <template v-else>
      <form class="flex flex-col gap-[7px] border-b border-line p-[18px]" @submit.prevent="onSave">
        <label for="daily-limit" class="text-xs font-semibold leading-none text-muted">SIGNALEMENTS PAR JOUR ET PAR PERSONNE</label>
        <div class="flex items-center gap-2.5">
          <input
            id="daily-limit" v-model.number="limit" type="number" :min="MIN" :max="MAX" step="1" data-testid="daily-limit"
            class="h-11 w-24 rounded-[10px] border border-line bg-white px-3.5 text-sm tabular-nums text-ink outline-none focus:border-brand-700"
          >
          <button
            type="submit" :disabled="!valid || limit === saved || abuse.saving.value" data-testid="daily-limit-save"
            class="h-11 rounded-[10px] bg-brand-700 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Enregistrer
          </button>
        </div>
        <p class="text-xs leading-[1.5]" :class="valid ? 'text-muted' : 'text-status-danger'">
          {{ valid ? 'Au-delà, l’habitant est invité à revenir le lendemain. Le compteur repart à minuit.' : `Entre ${MIN} et ${MAX}.` }}
        </p>
      </form>

      <div class="px-[18px] pb-2 pt-[18px] text-xs font-semibold leading-none text-muted">AUTEURS BLOQUÉS ({{ blocked.length }})</div>
      <p v-if="blocked.length === 0" class="px-[18px] pb-[18px] text-[13px] leading-[1.5] text-muted">
        Personne n’est bloqué. Le blocage se fait depuis la fiche d’un signalement.
      </p>
      <div
        v-for="entry in blocked" :key="entry.id" data-testid="blocked-author"
        class="flex items-center gap-3 border-t border-hairline px-[18px] py-3.5"
      >
        <AppIcon name="UserX" :size="17" :stroke-width="1.75" class="flex-none text-status-danger" />
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm font-semibold leading-[1.3] text-ink">
            {{ entry.report ? `${entry.report.reference ?? ''} ${entry.report.title}`.trim() : 'Signalement supprimé depuis' }}
          </div>
          <div class="text-xs leading-[1.4] text-muted">
            {{ entry.reason }} · bloqué le {{ formatDate(entry.createdAt) }}{{ entry.blockedBy ? ` par ${entry.blockedBy}` : '' }}
          </div>
        </div>
        <button
          class="h-8 flex-none rounded-lg border border-line px-3 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-50"
          :disabled="abuse.saving.value" @click="onUnblock(entry.id)"
        >
          Débloquer
        </button>
      </div>
      <p v-if="blocked.length > 0" class="border-t border-hairline px-[18px] py-3 text-xs leading-[1.5] text-faint">
        Un blocage s’éteint de lui-même au bout de douze mois.
      </p>
    </template>
  </div>
</template>
