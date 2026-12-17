<script setup lang="ts">
/** The panel's footer: the composer of the open thread, then the status actions, shown on every view. */
import { ref } from 'vue'
import type { Report, ReportStatus } from '@/types'
import type { DetailView } from './DetailRail.vue'
import type { ThreadKind } from './ThreadTabs.vue'
import ReportComposer from './ReportComposer.vue'
import InternalComposer from './InternalComposer.vue'
import NoCitizenNote from './NoCitizenNote.vue'
import ReportActions from './ReportActions.vue'

defineProps<{
  report: Report
  view: DetailView
  thread: ThreadKind
  noCitizen: boolean
  loading: boolean
  configuredRecipients: string[]
  sending: boolean
  uploading: boolean
  unreachable: boolean
  internalSending: boolean
  internalError: string | null
}>()

const emit = defineEmits<{
  send: [message: string, photoUrl: string | undefined, isResolution: boolean, isQuestion: boolean]
  pickPhoto: [file: File]
  sendInternal: [content: string, mentions: string[]]
  updateStatus: [status: ReportStatus, comment?: string]
  transmit: []
  changed: []
}>()

const composer = ref<InstanceType<typeof ReportComposer> | null>(null)
const internalComposer = ref<InstanceType<typeof InternalComposer> | null>(null)

defineExpose({
  reset: () => composer.value?.reset(),
  resetInternal: () => internalComposer.value?.reset(),
  setPhoto: (url: string) => composer.value?.setPhoto(url),
})
</script>

<template>
  <footer class="flex flex-none flex-col gap-3 border-t border-line bg-canvas px-[22px] py-3.5">
    <template v-if="view === 'messages' && thread === 'internal'">
      <InternalComposer
        ref="internalComposer"
        :sending="internalSending"
        @send="(content, mentions) => emit('sendInternal', content, mentions)"
      />
      <p v-if="internalError" class="text-xs text-status-danger" role="alert">{{ internalError }}</p>
    </template>

    <NoCitizenNote v-else-if="view === 'messages' && noCitizen" />

    <ReportComposer
      v-else-if="view === 'messages'"
      ref="composer"
      :sending="sending"
      :uploading="uploading"
      :unreachable="unreachable"
      @send="(...args) => emit('send', ...args)"
      @pick-photo="emit('pickPhoto', $event)"
    />

    <!-- Everywhere: an agent reading "c'est réparé, merci" must be able to close from here. -->
    <ReportActions
      :report="report"
      :loading="loading"
      :configured-recipients="configuredRecipients"
      @update-status="(status, comment) => emit('updateStatus', status, comment)"
      @transmit="emit('transmit')"
      @changed="emit('changed')"
    />
  </footer>
</template>
