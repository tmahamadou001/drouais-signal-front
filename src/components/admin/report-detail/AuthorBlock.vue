<script setup lang="ts">
/**
 * Empêcher l'auteur d'un signalement d'en envoyer d'autres.
 *
 * Sur la fiche et non dans « Plus d'actions » : on classe d'abord le signalement indésirable, et un
 * signalement clos n'a plus de menu — c'est justement là qu'on veut bloquer.
 */
import { ref } from 'vue'
import type { TeamView } from '@/types/team'
import AppIcon from '@/components/AppIcon.vue'
import LifecycleDialog from './LifecycleDialog.vue'
import { useAbuse } from '@/composables/useAbuse'

const props = defineProps<{ reportId: string; author: TeamView['author'] }>()
const emit = defineEmits<{ changed: [] }>()

const abuse = useAbuse()
const open = ref(false)

async function onBlock({ text }: { text: string }) {
  if (!(await abuse.block(props.reportId, text))) return
  open.value = false
  emit('changed')
}

async function onUnblock() {
  if (await abuse.unblock(props.reportId)) emit('changed')
}
</script>

<template>
  <div
    v-if="author?.blockable"
    class="mt-5 flex flex-none items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-2.5"
    data-testid="author-block"
  >
    <AppIcon
      :name="author.blocked ? 'UserX' : 'User'" :size="16" :stroke-width="1.75"
      class="flex-none" :class="author.blocked ? 'text-status-danger' : 'text-muted'"
    />
    <p class="min-w-0 flex-1 text-xs leading-[1.4] text-muted">
      <template v-if="author.blocked">
        <span class="font-semibold text-ink">Auteur bloqué.</span> Cette personne ne peut plus envoyer de signalement à votre commune.
      </template>
      <template v-else>Signalements abusifs ? Vous pouvez empêcher cette personne d’en envoyer d’autres.</template>
    </p>
    <button
      class="h-8 flex-none rounded-lg border border-line px-3 text-xs font-semibold transition-colors hover:bg-canvas disabled:opacity-50"
      :class="author.blocked ? 'text-brand-700' : 'text-status-danger'"
      :disabled="abuse.saving.value" data-testid="author-block-toggle"
      @click="author.blocked ? onUnblock() : (open = true)"
    >
      {{ author.blocked ? 'Débloquer' : 'Bloquer l’auteur' }}
    </button>

    <LifecycleDialog :open="open" mode="block" :saving="abuse.saving.value" @close="open = false" @submit="onBlock" />
  </div>
</template>
