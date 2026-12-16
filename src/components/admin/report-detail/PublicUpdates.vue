<script setup lang="ts">
/**
 * What the town hall tells everyone about this report, unlike the private exchange with its author.
 * Publishing needs a partner commune and an open, published report; the server enforces it.
 */
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import PublicUpdateComposer from '@/components/admin/report-detail/PublicUpdateComposer.vue'
import { usePublicUpdates } from '@/composables/usePublicUpdates'
import { PUBLIC_UPDATE_MAX_VISIBLE, type PublicUpdate } from '@/types/publicUpdate'

const props = defineProps<{
  reportId: string
  initial: PublicUpdate[]
  canAct: boolean
  isAdmin: boolean
  userId: string | null
  /** Partner commune, published and open report. */
  canPublish: boolean
}>()

const { updates, saving, publish, edit, retract } = usePublicUpdates(() => props.reportId)
watch(() => props.initial, (value) => { updates.value = [...value] }, { immediate: true })

const composing = ref(false)
const editingId = ref<string | null>(null)
const confirmingId = ref<string | null>(null)

const full = computed(() => updates.value.length >= PUBLIC_UPDATE_MAX_VISIBLE)
const mayChange = (update: PublicUpdate) => props.canAct && (props.isAdmin || update.authorId === props.userId)

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

async function onPublish(body: string) {
  if (await publish(body)) composing.value = false
}
async function onEdit(id: string, body: string) {
  if (await edit(id, body)) editingId.value = null
}
async function onRetract(id: string) {
  if (await retract(id)) confirmingId.value = null
}
</script>

<template>
  <section v-if="updates.length > 0 || (canAct && canPublish)" class="flex flex-col gap-[7px]" data-testid="public-updates">
    <div class="flex items-center justify-between gap-2">
      <span class="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold leading-none tracking-[0.08em] text-muted">
        <AppIcon name="Megaphone" :size="12" :stroke-width="2" />
        INFORMATIONS DE LA MAIRIE
      </span>
      <button
        v-if="canAct && canPublish && !composing && !full"
        type="button"
        class="text-xs font-semibold text-brand-700 hover:text-brand-800"
        data-testid="public-update-add"
        @click="composing = true"
      >
        Publier une information
      </button>
    </div>

    <p v-if="canAct && canPublish && full" class="text-xs text-muted">
      {{ PUBLIC_UPDATE_MAX_VISIBLE }} informations au plus : retirez-en une pour en publier une autre.
    </p>

    <PublicUpdateComposer v-if="composing" :saving="saving" submit-label="Publier" @submit="onPublish" @cancel="composing = false" />

    <ul v-if="updates.length > 0" class="flex flex-col gap-2">
      <li v-for="update in [...updates].reverse()" :key="update.id" class="rounded-[10px] bg-canvas px-3 py-2.5" data-testid="public-update">
        <PublicUpdateComposer
          v-if="editingId === update.id"
          :initial="update.body"
          :saving="saving"
          submit-label="Enregistrer"
          @submit="onEdit(update.id, $event)"
          @cancel="editingId = null"
        />
        <template v-else>
          <p class="whitespace-pre-line text-sm leading-[1.5] text-ink">{{ update.body }}</p>
          <div class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span>{{ when(update.createdAt) }}<template v-if="update.editedAt"> · modifiée</template></span>
            <span v-if="update.authorName">· {{ update.authorName }}</span>
            <template v-if="mayChange(update)">
              <template v-if="confirmingId === update.id">
                <span class="font-medium text-ink">Retirer pour tous ?</span>
                <button type="button" class="font-semibold text-status-danger" :disabled="saving" data-testid="public-update-confirm" @click="onRetract(update.id)">Retirer</button>
                <button type="button" class="font-semibold" @click="confirmingId = null">Garder</button>
              </template>
              <template v-else>
                <button type="button" class="font-semibold text-brand-700" data-testid="public-update-edit" @click="editingId = update.id">Modifier</button>
                <button type="button" class="font-semibold text-brand-700" data-testid="public-update-retract" @click="confirmingId = update.id">Retirer</button>
              </template>
            </template>
          </div>
        </template>
      </li>
    </ul>
  </section>
</template>
