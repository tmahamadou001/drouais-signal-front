<script setup lang="ts">
/** Échanges: two threads, two audiences — the resident and the team (team only). */
import { ref } from 'vue'
import type { ReportComment } from '@/types/comment'
import type { InternalMessage } from '@/types/team'
import ThreadTabs, { type ThreadKind } from './ThreadTabs.vue'
import InternalThread from './InternalThread.vue'
import ReportConversation from './ReportConversation.vue'

defineProps<{
  thread: ThreadKind
  canAct: boolean
  conversation: ReportComment[]
  conversationLoading: boolean
  internalMessages: InternalMessage[]
  internalLoading: boolean
}>()

const emit = defineEmits<{ select: [thread: ThreadKind]; zoom: [url: string] }>()

const internalThread = ref<InstanceType<typeof InternalThread> | null>(null)
const conversationView = ref<InstanceType<typeof ReportConversation> | null>(null)

/** Scrolls whichever thread is mounted. */
function scrollToEnd(behavior: ScrollBehavior = 'auto') {
  void internalThread.value?.scrollToEnd(behavior)
  conversationView.value?.scrollToEnd(behavior)
}

defineExpose({ scrollToEnd })
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-3">
    <ThreadTabs
      v-if="canAct"
      :active="thread"
      :internal-count="internalMessages.length"
      @select="emit('select', $event)"
    />
    <InternalThread
      v-if="thread === 'internal' && canAct"
      ref="internalThread"
      :messages="internalMessages"
      :loading="internalLoading"
    />
    <ReportConversation
      v-else
      ref="conversationView"
      :messages="conversation"
      :loading="conversationLoading"
      @zoom="emit('zoom', $event)"
    />
  </div>
</template>
