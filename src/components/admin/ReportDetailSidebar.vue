<script setup lang="ts">
/**
 * A report's detail panel, in three views (Fiche, Échanges, Journal) separated by a rail: the journal and
 * the conversation grow without bound and are not read at the same time. Header and status actions stay
 * visible on every view; the composer lives in Échanges only. Sub-blocks live in `report-detail/`.
 */
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import type { Report, StatusHistoryEntry, ReportStatus } from '@/types'
import { useApi } from '@/composables/useApi'
import { useAuthStore } from '@/stores/auth'
import { useTenantCategories } from '@/composables/useTenantCategories'
import { useReportComments } from '@/composables/useReportComments'
import { useInternalMessages } from '@/composables/useInternalMessages'
import { useActivity } from '@/composables/useActivity'
import { useTeamDirectory } from '@/composables/useTeamDirectory'
import type { TeamView } from '@/types/team'
import ReportHandoffs from './report-detail/ReportHandoffs.vue'
import { usePhotoUpload } from '@/composables/usePhotoUpload'
import AppIcon from '@/components/AppIcon.vue'
import PhotoLightbox from '@/components/PhotoLightbox.vue'
import TransmitDialog from '@/components/admin/TransmitDialog.vue'
import DetailRail, { type DetailView } from '@/components/admin/report-detail/DetailRail.vue'
import ReportOverview from '@/components/admin/report-detail/ReportOverview.vue'
import PublicUpdates from '@/components/admin/report-detail/PublicUpdates.vue'
import type { PublicUpdate } from '@/types/publicUpdate'
import ReportJournal from '@/components/admin/report-detail/ReportJournal.vue'
import JournalSkeleton from '@/components/admin/report-detail/JournalSkeleton.vue'
import ReportConversation from '@/components/admin/report-detail/ReportConversation.vue'
import ReportComposer from '@/components/admin/report-detail/ReportComposer.vue'
import NoCitizenNote from '@/components/admin/report-detail/NoCitizenNote.vue'
import AuthorBlock from '@/components/admin/report-detail/AuthorBlock.vue'
import ReportActions from '@/components/admin/report-detail/ReportActions.vue'
import { isClosed } from '@/lib/reportStatus'
import ReportAssignment from '@/components/admin/report-detail/ReportAssignment.vue'
import AssignDialog from '@/components/admin/report-detail/AssignDialog.vue'
import InternalThread from '@/components/admin/report-detail/InternalThread.vue'
import InternalComposer from '@/components/admin/report-detail/InternalComposer.vue'

const props = withDefaults(defineProps<{
  open: boolean
  report: Report | null
  loading?: boolean
  /** Is there a report before / after in the displayed list? */
  hasPrevious?: boolean
  hasNext?: boolean
  /** Unread resident replies, for the rail badge. */
  unread?: number
  /** Which view to open. The bell opens Échanges: one clicks it because a resident replied. */
  initialView?: DetailView
  /** Which thread to open in Échanges: the resident's or the team's. */
  initialThread?: 'citizen' | 'internal'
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
  /** The report was assigned (or unassigned): the list and counters moved. */
  assigned: []
}>()

const { apiFetch } = useApi()
const { getCategoryLabel, getCategorySla, getServiceEmails, isOverdue } = useTenantCategories()

/** An observer reads and writes nothing: buttons disappear rather than grey out. The server refuses anyway. */
const { canAct, isAdmin, user } = storeToRefs(useAuthStore())

/** The report as the server knows it now: the list copy opens instantly, the detail corrects it on arrival. */
const detail = ref<Report | null>(null)

const report = computed(() => detail.value ?? props.report)

const reportId = computed(() => report.value?.id ?? '')

const receivedAt = computed(() =>
  report.value
    ? new Date(report.value.created_at).toLocaleString('fr-FR', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : ''
)

// ─── Deadline ───

const slaHours = computed(() => (report.value ? getCategorySla(report.value.category) : 0))

const deadline = computed(() =>
  report.value ? new Date(Date.parse(report.value.created_at) + slaHours.value * 3600_000) : null
)

const overdue = computed(() => (report.value ? isOverdue(report.value) : false))

/** Overdue in whole days, rounded down. */
const overdueDays = computed(() => {
  if (!deadline.value || !overdue.value) return 0
  return Math.max(1, Math.floor((Date.now() - deadline.value.getTime()) / 86_400_000))
})

// ─── Follow-up and contact ───

const history = ref<StatusHistoryEntry[]>([])

/** Assignment and organisation events: returned to the team only. */
const team = ref<TeamView | null>(null)
const publicUpdates = ref<PublicUpdate[]>([])

/** True only during a report's first load: a refresh must not flash the journal skeleton. */
const historyLoading = ref(false)

/** How the resident can be notified, computed by the server (same rule as the e-mail recipient). */
const contact = ref<{ channel: 'account' | 'email' | 'none'; reachable: boolean } | null>(null)

/** True only when the server answered "no". */
const citizenUnreachable = computed(() => contact.value?.reachable === false)

/** A report typed in by the commune has nobody on the other side (unlike `citizenUnreachable`). */
const noCitizen = computed(() => report.value?.source === 'agent')

/**
 * Loads the detail: fresh report, history, contact, public updates. `reset` empties the previous report's
 * data only when opening another one, so a refresh does not flicker.
 */
async function loadDetail(id: string, { reset = true } = {}) {
  if (reset) {
    detail.value = null
    history.value = []
    team.value = null
    publicUpdates.value = []
    contact.value = null
    historyLoading.value = true
  }

  try {
    const data = await apiFetch<{
      report: Report
      history: StatusHistoryEntry[]
      contact: { channel: 'account' | 'email' | 'none'; reachable: boolean }
      team?: TeamView
      public_updates?: PublicUpdate[]
    }>(`/api/reports/${id}`)

    // A response arriving after switching reports must not overwrite the current one.
    if (props.report?.id !== id) return

    detail.value = data.report ?? null
    history.value = data.history ?? []
    contact.value = data.contact ?? null
    team.value = data.team ?? null
    publicUpdates.value = data.public_updates ?? []

    // The table row holds the same stale copy: fix it so panel and list agree once closed.
    if (data.report) emit('refreshed', data.report)
  } catch {
    // Shown without dates and without the contact warning: less information, never false.
  } finally {
    // In `finally`: a failure must not leave the screen loading forever.
    if (props.report?.id === id) historyLoading.value = false
  }
}

// ─── Conversation ───

const { comments, loading: commentsLoading, sending, load: loadComments, postAgentMessage } =
  useReportComments(reportId)

/** The conversation flattened in order: `GET /comments` nests resident replies under agent messages. */
const conversation = computed(() =>
  comments.value.flatMap((thread) => [thread, ...(thread.replies ?? [])])
)

const { uploading, uploadResolutionPhoto } = usePhotoUpload()

// ─── Internal exchanges ───

const internal = useInternalMessages(reportId)
const activity = useActivity()
const directory = useTeamDirectory()

/** Thread shown in Échanges. Only the team sees the internal tab. */
const thread = ref<'citizen' | 'internal'>(props.initialThread)
const internalThread = ref<InstanceType<typeof InternalThread> | null>(null)
const internalComposer = ref<InstanceType<typeof InternalComposer> | null>(null)

async function onSendInternal(content: string, mentions: string[]) {
  const ok = await internal.send(content, mentions)
  if (!ok) return
  internalComposer.value?.reset()
  void internalThread.value?.scrollToEnd('smooth')
}

const assignOpen = ref(false)

async function onAssigned() {
  if (props.report?.id) await loadDetail(props.report.id, { reset: false })
  emit('assigned')
}

const composer = ref<InstanceType<typeof ReportComposer> | null>(null)
const conversationView = ref<InstanceType<typeof ReportConversation> | null>(null)
const lightboxUrl = ref<string | null>(null)

/**
 * The panel switches reports without unmounting: reload everything keyed by id, and clear the draft so a
 * message is never sent to the wrong resident.
 */
watch(
  () => props.report?.id,
  async (id) => {
    if (!id) return
    composer.value?.reset()
    internalComposer.value?.reset()
    internal.reset()
    thread.value = props.initialThread
    // Opening a report by another path than the bell marks its activity lines read.
    void activity.markReportRead(id)
    void directory.load()
    await Promise.all([loadDetail(id), loadComments(), canAct.value ? internal.load() : Promise.resolve()])
    await nextTick()
    conversationView.value?.scrollToEnd()
  },
  { immediate: true }
)

/** The status moved in the list: the journal has one more entry (the id watcher does not fire). */
watch(
  () => props.report?.status,
  (next, previous) => {
    if (!props.report?.id || next === previous || previous === undefined) return
    void loadDetail(props.report.id, { reset: false })
  }
)

/** Coming back to the tab reloads the detail: a signal, not a timer. */
function refreshOnReturn() {
  if (document.visibilityState !== 'visible') return
  if (!props.open || !props.report?.id) return
  void loadDetail(props.report.id, { reset: false })
  void loadComments()
  if (canAct.value) void internal.load()
}

onMounted(() => {
  document.addEventListener('visibilitychange', refreshOnReturn)
  window.addEventListener('focus', refreshOnReturn)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', refreshOnReturn)
  window.removeEventListener('focus', refreshOnReturn)
})

async function onPickPhoto(file: File) {
  if (!report.value) return
  const url = await uploadResolutionPhoto(file, report.value.id)
  if (url) composer.value?.setPhoto(url)
}

async function onSend(message: string, photoUrl: string | undefined, isResolution: boolean, isQuestion: boolean) {
  const ok = await postAgentMessage(message, photoUrl, isResolution, isQuestion)
  if (!ok) return

  composer.value?.reset()
  await nextTick()
  conversationView.value?.scrollToEnd('smooth')
}

// ─── Actions ───

function updateStatus(status: ReportStatus, comment?: string) {
  if (report.value) emit('updateStatus', report.value.id, status, comment)
}

const transmitOpen = ref(false)

const configuredRecipients = computed(() =>
  report.value ? getServiceEmails(report.value.category) : []
)

// ─── Current view ───

const view = ref<DetailView>(props.initialView)

/**
 * The rail badge counts what is worth reading (reasoned entries), not every status change: always lower
 * than what the view shows, never higher.
 */
const journalCount = computed(() =>
  history.value.filter((entry) => Boolean(entry.comment?.trim())).length
)

/** Switching reports returns to the opening view. */
watch(() => props.report?.id, () => { view.value = props.initialView })

// `initialView` changes when the bell points at the open report: the only signal that reaches it.
watch(() => props.initialView, (next) => { view.value = next })
watch(() => props.initialThread, (next) => { thread.value = next })

/** The conversation scrolls to the bottom whenever one comes back to it. */
watch([view, thread], async ([nextView, nextThread]) => {
  if (nextView !== 'messages') return
  await nextTick()
  if (nextThread === 'internal') void internalThread.value?.scrollToEnd()
  else conversationView.value?.scrollToEnd()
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

            <!-- The header is not partitioned: it says which report this is, whatever the view. -->
            <header class="flex flex-none items-center gap-2.5 whitespace-nowrap border-b border-line px-[22px] py-[18px]">
              <div class="flex min-w-0 flex-1 flex-col gap-[3px]">
                <h2 class="text-base font-bold leading-[1.2] tracking-[-0.01em] text-brand-900">
                  Détail du signalement
                </h2>
                <p class="truncate text-xs font-medium leading-none tabular-nums text-muted">
                  {{ report.reference }} · reçu le {{ receivedAt }}
                </p>
              </div>

              <button
                class="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] border border-line transition-colors hover:bg-canvas disabled:opacity-40"
                :disabled="!hasPrevious"
                title="Signalement précédent"
                @click="emit('previous')"
              >
                <AppIcon name="ChevronUp" :size="17" :stroke-width="2" class="text-muted" />
              </button>
              <button
                class="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] border border-line transition-colors hover:bg-canvas disabled:opacity-40"
                :disabled="!hasNext"
                title="Signalement suivant"
                @click="emit('next')"
              >
                <AppIcon name="ChevronDown" :size="17" :stroke-width="2" class="text-muted" />
              </button>
              <button
                class="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] bg-status-pending-bg transition-colors hover:bg-line"
                title="Fermer"
                @click="emit('close')"
              >
                <AppIcon name="X" :size="18" :stroke-width="2" class="text-ink" />
              </button>
            </header>

            <!-- Who has the report: on every view, like the status. -->
            <ReportAssignment
              :team="team"
              :can-act="canAct"
              :closed="isClosed(report.status)"
              @assign="assignOpen = true"
            />

            <!-- Where it went outside the town hall, if anywhere. -->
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
                <AuthorBlock
                  v-if="isAdmin"
                  :report-id="report.id"
                  :author="team?.author"
                  @changed="report && loadDetail(report.id, { reset: false })"
                />
              </template>

              <!-- Two threads, two audiences: the resident and the team. -->
              <div v-else-if="view === 'messages'" class="flex min-h-0 flex-1 flex-col gap-3">
                <div v-if="canAct" class="flex flex-none gap-1.5 rounded-[10px] bg-canvas p-1" role="tablist" aria-label="Fil de discussion">
                  <button
                    v-for="option in ([['citizen', 'Habitant'], ['internal', 'Interne']] as const)" :key="option[0]"
                    role="tab" :aria-selected="thread === option[0]"
                    class="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors"
                    :class="thread === option[0] ? 'bg-white text-brand-900 shadow-sm' : 'text-muted hover:text-ink'"
                    :data-testid="`thread-${option[0]}`"
                    @click="thread = option[0]"
                  >
                    <AppIcon :name="option[0] === 'internal' ? 'Lock' : 'MessageSquare'" :size="13" :stroke-width="1.9" />
                    {{ option[1] }}
                    <span v-if="option[0] === 'internal' && internal.messages.value.length > 0" class="text-[11px] tabular-nums text-muted">
                      {{ internal.messages.value.length }}
                    </span>
                  </button>
                </div>

                <InternalThread
                  v-if="thread === 'internal' && canAct"
                  ref="internalThread"
                  :messages="internal.messages.value"
                  :loading="internal.loading.value"
                />
                <ReportConversation
                  v-else
                  ref="conversationView"
                  :messages="conversation"
                  :loading="commentsLoading"
                  @zoom="lightboxUrl = $event"
                />
              </div>

              <!-- What an external service replied lands here. -->
              <template v-else>
                <JournalSkeleton v-if="historyLoading" />

                <ReportJournal v-else :history="history" :events="team?.events ?? []" />
                <!-- Based on history, not `journalCount`, which only counts reasoned entries. -->
                <p
                  v-if="!historyLoading && history.length === 0"
                  class="text-[13px] leading-[1.5] text-muted"
                >
                  Aucun changement de statut pour l’instant. Chaque étape s’inscrira ici,
                  avec son auteur et sa date — et le motif quand il y en a un.
                </p>
              </template>
            </div>

            <footer
              v-if="canAct"
              class="flex flex-none flex-col gap-3 border-t border-line bg-canvas px-[22px] py-3.5"
            >
              <!-- The composer belongs to the conversation. -->
              <template v-if="view === 'messages' && thread === 'internal'">
                <InternalComposer ref="internalComposer" :sending="internal.sending.value" @send="onSendInternal" />
                <p v-if="internal.error.value" class="text-xs text-status-danger" role="alert">{{ internal.error.value }}</p>
              </template>

              <NoCitizenNote v-else-if="view === 'messages' && noCitizen" />

              <ReportComposer
                v-else-if="view === 'messages' && canAct"
                ref="composer"
                :sending="sending"
                :uploading="uploading"
                :unreachable="citizenUnreachable"
                @send="onSend"
                @pick-photo="onPickPhoto"
              />

              <!-- Actions are everywhere: an agent reading "c'est réparé, merci" must be able to close from here. -->
              <ReportActions
                v-if="canAct"
                :report="report"
                :loading="loading"
                :configured-recipients="configuredRecipients"
                @update-status="updateStatus"
                @transmit="transmitOpen = true"
                @changed="report && loadDetail(report.id, { reset: false })"
              />
            </footer>
          </div>

          <DetailRail
            :active="view"
            :unread="unread"
            :journal-count="journalCount"
            @select="view = $event"
          />
        </aside>

        <AssignDialog
          :open="assignOpen"
          :report-id="report.id"
          :category-label="getCategoryLabel(report.category)"
          :team="team"
          :is-admin="isAdmin"
          @close="assignOpen = false"
          @assigned="onAssigned"
        />

        <TransmitDialog
          :open="transmitOpen"
          :report-ids="[report.id]"
          :category-label="getCategoryLabel(report.category)"
          :configured="configuredRecipients"
          @close="transmitOpen = false"
          @transmitted="emit('transmitted')"
        />

        <PhotoLightbox
          :open="lightboxUrl !== null"
          :image-url="lightboxUrl ?? ''"
          :alt="report.title"
          @close="lightboxUrl = null"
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
