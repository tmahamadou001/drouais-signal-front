<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import TemplatePicker from '@/components/admin/report-detail/TemplatePicker.vue'
import { useReplyTemplates } from '@/composables/useReplyTemplates'
import { containsPersonalData, PUBLIC_UPDATE_MAX_LENGTH } from '@/types/publicUpdate'

const props = defineProps<{ initial?: string; saving: boolean; submitLabel: string }>()
const emit = defineEmits<{ submit: [body: string]; cancel: [] }>()

const body = ref(props.initial ?? '')
watch(() => props.initial, (value) => { body.value = value ?? '' })

const trimmed = computed(() => body.value.trim())
const personal = computed(() => containsPersonalData(trimmed.value))
const canSubmit = computed(() => !props.saving && trimmed.value.length > 0 && trimmed.value.length <= PUBLIC_UPDATE_MAX_LENGTH && !personal.value)

const replyTemplates = useReplyTemplates()
onMounted(() => void replyTemplates.load())

/** Inserts a public template; the agent rereads and adapts before publishing. */
function insertTemplate(text: string) {
  body.value = (body.value.trim() ? `${body.value.trimEnd()}\n${text}` : text).slice(0, PUBLIC_UPDATE_MAX_LENGTH)
}

function submit() {
  if (canSubmit.value) emit('submit', trimmed.value)
}

defineExpose({ clear: () => { body.value = '' } })
</script>

<template>
  <form class="flex flex-col gap-2" data-testid="public-update-composer" @submit.prevent="submit">
    <textarea
      v-model="body"
      rows="3"
      :maxlength="PUBLIC_UPDATE_MAX_LENGTH"
      class="w-full resize-none rounded-[10px] border border-line bg-white px-3 py-2 text-sm leading-[1.5] text-ink placeholder:text-faint focus:border-brand-700 focus:outline-none"
      placeholder="Ex. : La pièce est commandée, intervention prévue la semaine prochaine."
      aria-label="Information publique"
    />
    <p v-if="personal" class="text-xs font-medium text-status-danger" data-testid="public-update-personal">
      Ce message sera public : retirez l’adresse e-mail ou le numéro de téléphone.
    </p>
    <div class="flex items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-3">
        <TemplatePicker :templates="replyTemplates.publicTemplates.value" @pick="insertTemplate" />
        <span class="truncate text-xs text-faint">Visible par tous, sans votre nom · {{ trimmed.length }}/{{ PUBLIC_UPDATE_MAX_LENGTH }}</span>
      </div>
      <div class="flex gap-2">
        <button type="button" class="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted hover:bg-canvas" @click="emit('cancel')">Annuler</button>
        <button
          type="submit"
          :disabled="!canSubmit"
          class="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
          data-testid="public-update-submit"
        >
          {{ submitLabel }}
        </button>
      </div>
    </div>
  </form>
</template>
