<script setup lang="ts">
/**
 * The reply box to the resident. The warning on top matters most: writing into the void is the costliest
 * failure here (the agent thinks they answered, the resident got nothing).
 */
import { ref, onMounted } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useReplyTemplates } from '@/composables/useReplyTemplates'
import TemplatePicker from '@/components/admin/report-detail/TemplatePicker.vue'

defineProps<{
  sending: boolean
  uploading: boolean
  /** The resident left no way to be contacted. */
  unreachable: boolean
}>()

const emit = defineEmits<{
  send: [message: string, photoUrl: string | undefined, isResolution: boolean, isQuestion: boolean]
  pickPhoto: [file: File]
}>()

const MAX_MESSAGE = 500

const replyTemplates = useReplyTemplates()
onMounted(() => void replyTemplates.load())

/** A template is inserted, never sent: the agent rereads and adapts. */
function insertTemplate(body: string) {
  draft.value = (draft.value.trim() ? `${draft.value.trimEnd()}\n${body}` : body).slice(0, MAX_MESSAGE)
}

const draft = ref('')
const photoUrl = ref('')
const isResolutionPhoto = ref(false)
/** "Demander une précision": the message awaits an answer, and the list shows it. */
const isQuestion = ref(false)
const photoInput = ref<HTMLInputElement | null>(null)

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('pickPhoto', file)
  input.value = ''
}

function send() {
  if (!draft.value.trim()) return
  emit('send', draft.value, photoUrl.value || undefined, isResolutionPhoto.value, isQuestion.value)
}

/** The parent clears the draft once sending is confirmed, not before. */
function reset() {
  draft.value = ''
  photoUrl.value = ''
  isResolutionPhoto.value = false
  isQuestion.value = false
}

function setPhoto(url: string) {
  photoUrl.value = url
}

defineExpose({ reset, setPhoto })
</script>

<template>
  <div
    v-if="unreachable"
    class="flex items-start gap-2.5 rounded-xl border border-[#F5D9A8] bg-status-progress-bg px-3.5 py-3"
  >
    <AppIcon name="BellOff" :size="16" :stroke-width="1.75" class="mt-px flex-none text-status-progress-fg" />
    <p class="text-xs leading-[1.5] text-status-progress-fg">
      <span class="font-semibold">Cet habitant n’a laissé aucun moyen de contact.</span>
      Votre message ne lui sera ni envoyé par e-mail ni notifié : il ne le verra que
      s’il rouvre son signalement dans l’application.
    </p>
  </div>

  <div class="flex flex-col gap-2.5 rounded-xl border border-line bg-white px-3.5 py-3">
    <textarea
      v-model="draft"
      rows="2"
      :maxlength="MAX_MESSAGE"
      placeholder="Votre message pour l’habitant…"
      class="resize-none bg-transparent text-sm leading-[1.5] text-ink outline-none placeholder:text-faint"
    />

    <label class="flex items-center gap-2 text-xs font-medium text-muted" data-testid="question-toggle">
      <input v-model="isQuestion" type="checkbox" class="accent-brand-700" />
      Demander une précision — l’habitant peut répondre à l’e-mail
    </label>

    <div v-if="photoUrl" class="flex items-center gap-2.5">
      <img :src="photoUrl" alt="" class="h-12 w-12 rounded-lg border border-line object-cover" />
      <label class="flex items-center gap-1.5 text-xs font-medium text-muted">
        <input v-model="isResolutionPhoto" type="checkbox" class="accent-brand-700" />
        Photo de résolution
      </label>
      <button class="text-xs font-semibold text-status-danger hover:underline" @click="photoUrl = ''">
        Retirer
      </button>
    </div>

    <div class="flex items-center gap-2.5 whitespace-nowrap">
      <input ref="photoInput" type="file" accept="image/*" class="hidden" @change="onFile" />
      <TemplatePicker :templates="replyTemplates.citizenTemplates.value" @pick="insertTemplate" />
      <button
        class="flex flex-none items-center gap-1.5 text-xs font-semibold leading-none text-brand-700 disabled:opacity-50"
        :disabled="uploading"
        @click="photoInput?.click()"
      >
        <AppIcon name="Paperclip" :size="14" :stroke-width="1.75" />
        {{ uploading ? 'Envoi…' : 'Joindre une photo' }}
      </button>

      <span class="ml-auto flex-none text-[11px] font-medium leading-none tabular-nums text-faint">
        {{ draft.length }} / {{ MAX_MESSAGE }}
      </span>

      <button
        class="flex h-[34px] flex-none items-center gap-[7px] rounded-[10px] px-3 text-[13px] font-semibold leading-none transition-colors"
        :class="draft.trim() && !sending
          ? 'bg-brand-700 text-white hover:bg-brand-800'
          : 'cursor-not-allowed bg-brand-100 text-[#8FA9CB]'"
        :disabled="!draft.trim() || sending"
        @click="send"
      >
        <AppIcon name="Send" :size="15" :stroke-width="2" />
        {{ sending ? 'Envoi…' : isQuestion ? 'Demander' : 'Envoyer' }}
      </button>
    </div>
  </div>
</template>
