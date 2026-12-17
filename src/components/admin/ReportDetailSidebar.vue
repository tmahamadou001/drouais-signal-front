<script setup lang="ts">
/**
 * A report's detail panel, in three views (Fiche, Échanges, Journal) separated by a rail: the journal and
 * the conversation grow without bound and are not read together. Header, assignment and status actions
 * stay on every view; the composer lives in Échanges only. Sub-blocks live in `report-detail/`.
 */
import { ref, computed, watch, nextTick, toRef } from 'vue'
import { storeToRefs } from 'pinia'
import type { Report, ReportStatus } from '@/types'
import { useAuthStore } from '@/stores/auth'
import { useTenantCategories } from '@/composables/useTenantCategories'
import { useReportComments } from '@/composables/useReportComments'
import { useInternalMessages } from '@/composables/useInternalMessages'
import { useActivity } from '@/composables/useActivity'
import { useTeamDirectory } from '@/composables/useTeamDirectory'
import { usePhotoUpload } from '@/composables/usePhotoUpload'
import { useReportDetail } from '@/composables/useReportDetail'
import { useRefreshOnReturn } from '@/composables/useRefreshOnReturn'
import { isClosed } from '@/lib/reportStatus'
import DetailRail, { type DetailView } from './report-detail/DetailRail.vue'
import DetailHeader from './report-detail/DetailHeader.vue'
import DetailFooter from './report-detail/DetailFooter.vue'
import type { ThreadKind } from './report-detail/ThreadTabs.vue'
import MessagesView from './report-detail/MessagesView.vue'
import DetailDialogs from './report-detail/DetailDialogs.vue'
import JournalView from './report-detail/JournalView.vue'
import ReportHandoffs from './report-detail/ReportHandoffs.vue'
import ReportOverview from './report-detail/ReportOverview.vue'
import PublicUpdates from './report-detail/PublicUpdates.vue'
import AuthorBlock from './report-detail/AuthorBlock.vue'
import ReportAssignment from './report-detail/ReportAssignment.vue'

const props = withDefaults(defineProps<{
  open: boolean
  report: Report | null
  loading?: boolean
  hasPrevious?: boolean
  hasNext?: boolean
  /** Unread resident replies, for the rail badge. */
  unread?: number
  /** The bell opens Échanges: one clicks it because a resident replied. */
  initialView?: DetailView
  initialThread?: ThreadKind
}>(), {
  loading: false,
  hasPrevious: false,
  hasNext: false,
  unread: 0,
  initialView: 'overview',
  initialThread: 'citizen',
})

const emit = defineEmits<{
  close: []
  previous: []
  next: []
  updateStatus: [reportId: string, status: ReportStatus, comment?: string]
  transmitted: []
  /** The server returned a fresher version than the list's. */
  refreshed: [report: Report]
  /** The report was (un)assigned: the list and counters moved. */
  assigned: []
}>()

const { getCategoryLabel, getServiceEmails } = useTenantCategories()

/** An observer reads and writes nothing: buttons disappear rather than grey out. The server refuses anyway. */
const { canAct, isAdmin, user } = storeToRefs(useAuthStore())

const {
  report, history, team, publicUpdates, historyLoading, contact,
  citizenUnreachable, noCitizen, slaHours, deadline, overdue, overdueDays, loadDetail,
} = useReportDetail(toRef(props, 'report'), (fresh) => emit('refreshed', fresh))

const reportId = computed(() => report.value?.id ?? '')
const reload = () => { if (props.report?.id) void loadDetail(props.report.id, { reset: false }) }

// ─── Conversations ───

const { comments, loading: commentsLoading, sending, load: loadComments, postAgentMessage } =
  useReportComments(reportId)

/** Flattened in order: `GET /comments` nests resident replies under agent messages. */
const conversation = computed(() =>
  comments.value.flatMap((entry) => [entry, ...(entry.replies ?? [])])
)

const { uploading, uploadResolutionPhoto } = usePhotoUpload()
const internal = useInternalMessages(reportId)
const activity = useActivity()
const directory = useTeamDirectory()

const thread = ref<ThreadKind>(props.initialThread)
const messagesView = ref<InstanceType<typeof MessagesView> | null>(null)
const footer = ref<InstanceType<typeof DetailFooter> | null>(null)
const lightboxUrl = ref<string | null>(null)
const assignOpen = ref(false)
const transmitOpen = ref(false)

async function onSendInternal(content: string, mentions: string[]) {
  if (!(await internal.send(content, mentions))) return
  footer.value?.resetInternal()
  messagesView.value?.scrollToEnd('smooth')
}

async function onPickPhoto(file: File) {
  if (!report.value) return
  const url = await uploadResolutionPhoto(file, report.value.id)
  if (url) footer.value?.setPhoto(url)
}

async function onSend(message: string, photoUrl: string | undefined, isResolution: boolean, isQuestion: boolean) {
  if (!(await postAgentMessage(message, photoUrl, isResolution, isQuestion))) return
  footer.value?.reset()
  await nextTick()
  messagesView.value?.scrollToEnd('smooth')
}

async function onAssigned() {
  if (props.report?.id) await loadDetail(props.report.id, { reset: false })
  emit('assigned')
}

function updateStatus(status: ReportStatus, comment?: string) {
  if (report.value) emit('updateStatus', report.value.id, status, comment)
}

const configuredRecipients = computed(() => (report.value ? getServiceEmails(report.value.category) : []))

// ─── Loading ───

const view = ref<DetailView>(props.initialView)

/** Switching reports without unmounting: reload by id, and clear drafts so nothing goes to the wrong resident. */
watch(
  () => props.report?.id,
  async (id) => {
    if (!id) return
    footer.value?.reset()
    footer.value?.resetInternal()
    internal.reset()
    thread.value = props.initialThread
    view.value = props.initialView
    void activity.markReportRead(id)
    void directory.load()
    await Promise.all([loadDetail(id), loadComments(), canAct.value ? internal.load() : Promise.resolve()])
    await nextTick()
    messagesView.value?.scrollToEnd()
  },
  { immediate: true }
)

/** The status moved in the list: the journal has one more entry. */
watch(
  () => props.report?.status,
  (next, previous) => {
    if (next !== previous && previous !== undefined) reload()
  }
)

useRefreshOnReturn(() => {
  if (!props.open || !props.report?.id) return
  reload()
  void loadComments()
  if (canAct.value) void internal.load()
})

/** Badge counts reasoned entries only: always lower than what the journal shows, never higher. */
const journalCount = computed(() => history.value.filter((entry) => Boolean(entry.comment?.trim())).length)

// `initialView` changes when the bell points at the open report: the only signal that reaches it.
watch(() => props.initialView, (next) => { view.value = next })
watch(() => props.initialThread, (next) => { thread.value = next })

/** Back on a conversation: scroll to its end. */
watch([view, thread], async ([nextView]) => {
  if (nextView !== 'messages') return
  await nextTick()
  messagesView.value?.scrollToEnd()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="slideover">
      <div v-if="open && report" class="font-ui fixed inset-0 z-50">
        <div class="absolute inset-0 bg-brand-900/30" @click="emit('close')" />

        <aside
          class="absolute inset-y-0 right-0 flex w-full max-w-[720px] border-l border-line bg-white shadow-[-18px_0_48px_rgba(15,43,74,.18)]"
        >
          <div class="flex min-w-0 flex-1 flex-col">
            <DetailHeader
              :reference="report.reference"
              :created-at="report.created_at"
              :has-previous="hasPrevious"
              :has-next="hasNext"
              @previous="emit('previous')"
              @next="emit('next')"
              @close="emit('close')"
            />

            <ReportAssignment :team="team" :can-act="canAct" :closed="isClosed(report.status)" @assign="assignOpen = true" />
            <ReportHandoffs :team="team" />

            <!-- A single scroll area, one list at a time. -->
            <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-[22px] py-5">
              <template v-if="view === 'overview'">
                <ReportOverview
                  :report="report"
                  :history="history"
                  :category-label="getCategoryLabel(report.category)"
                  :sla-hours="slaHours"
                  :deadline="deadline"
                  :overdue="overdue"
                  :overdue-days="overdueDays"
                  :contact="contact"
                  :unreachable="citizenUnreachable"
                  @zoom="lightboxUrl = $event"
                >
                  <template #after-trail>
                    <PublicUpdates
                      :report-id="report.id"
                      :initial="publicUpdates"
                      :can-act="canAct"
                      :is-admin="isAdmin"
                      :user-id="user?.id ?? null"
                      :can-publish="report.partner === true && report.is_published === true && !isClosed(report.status)"
                    />
                  </template>
                </ReportOverview>
                <AuthorBlock v-if="isAdmin" :report-id="report.id" :author="team?.author" @changed="reload" />
              </template>

              <MessagesView
                v-else-if="view === 'messages'"
                ref="messagesView"
                :thread="thread"
                :can-act="canAct"
                :conversation="conversation"
                :conversation-loading="commentsLoading"
                :internal-messages="internal.messages.value"
                :internal-loading="internal.loading.value"
                @select="thread = $event"
                @zoom="lightboxUrl = $event"
              />

              <JournalView v-else :history="history" :events="team?.events ?? []" :loading="historyLoading" />
            </div>

            <DetailFooter
              v-if="canAct"
              ref="footer"
              :report="report"
              :view="view"
              :thread="thread"
              :no-citizen="noCitizen"
              :loading="loading"
              :configured-recipients="configuredRecipients"
              :sending="sending"
              :uploading="uploading"
              :unreachable="citizenUnreachable"
              :internal-sending="internal.sending.value"
              :internal-error="internal.error.value"
              @send="onSend"
              @pick-photo="onPickPhoto"
              @send-internal="onSendInternal"
              @update-status="updateStatus"
              @transmit="transmitOpen = true"
              @changed="reload"
            />
          </div>

          <DetailRail :active="view" :unread="unread" :journal-count="journalCount" @select="view = $event" />
        </aside>

        <DetailDialogs
          :report="report"
          :team="team"
          :is-admin="isAdmin"
          :category-label="getCategoryLabel(report.category)"
          :configured-recipients="configuredRecipients"
          :assign-open="assignOpen"
          :transmit-open="transmitOpen"
          :lightbox-url="lightboxUrl"
          @close-assign="assignOpen = false"
          @assigned="onAssigned"
          @close-transmit="transmitOpen = false"
          @transmitted="emit('transmitted')"
          @close-lightbox="lightboxUrl = null"
        />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.slideover-enter-active,
.slideover-leave-active {
  transition: opacity 0.3s ease;
}
.slideover-enter-active aside,
.slideover-leave-active aside {
  transition: transform 0.3s ease;
}
.slideover-enter-from,
.slideover-leave-to {
  opacity: 0;
}
.slideover-enter-from aside,
.slideover-leave-to aside {
  transform: translateX(100%);
}
</style>
