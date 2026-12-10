<script setup lang="ts">
/**
 * La modération — super-administrateur uniquement.
 *
 * Elle n'existe que pour les communes ouvertes au public sans mairie
 * (migration 040), et c'est la contrepartie exacte de la décision de publier
 * sans elles : si nous publions, nous répondons de ce qui est publié. Partout
 * ailleurs, ce sont les agents de la commune qui modèrent, depuis leur propre
 * écran de signalements.
 *
 * L'écran est une liste de cartes compactes, par ordre d'arrivée. La modération
 * se fait à l'arrivée : ce qu'on veut voir en l'ouvrant, c'est ce qui vient de
 * devenir public — et ce qui pose problème est presque toujours dans l'image,
 * qu'un clic sur la vignette agrandit.
 */
import { ref, onMounted, computed } from 'vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import ListPager from '@/components/ui/ListPager.vue'
import ModerationFilters, { NO_FILTERS, type ModerationFilter } from '@/components/admin/moderation/ModerationFilters.vue'
import ModerationCard from '@/components/admin/moderation/ModerationCard.vue'
import {
  MODERATION_COPY,
  reasonAccepted,
  type ModerationAction,
  type ModerationItem,
} from '@/lib/moderation'

const { apiFetch } = useApi()
const toast = useToast()

const PAGE_SIZE = 15

const items = ref<ModerationItem[]>([])
const page = ref(1)
const total = ref(0)
const communes = ref<{ slug: string; name: string }[]>([])
const filters = ref<ModerationFilter>({ ...NO_FILTERS })
const filtered = computed(() => Object.values(filters.value).some(Boolean))
const list = ref<HTMLElement | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

/** Le geste en cours de confirmation : quel signalement, et lequel des trois. */
const pending = ref<{ item: ModerationItem; action: ModerationAction } | null>(null)
const reason = ref('')
const submitting = ref(false)

/** La photo agrandie, le temps d'un coup d'œil. */
const zoomed = ref<ModerationItem | null>(null)

const copy = computed(() => (pending.value ? MODERATION_COPY[pending.value.action] : null))
const ready = computed(() => reasonAccepted(reason.value))

/** Deux filtres changés vite : seule la dernière lecture a le droit de s'afficher. */
let latest = 0

const load = async () => {
  const turn = ++latest
  loading.value = true
  error.value = null
  try {
    const params = new URLSearchParams({ page: String(page.value), limit: String(PAGE_SIZE) })
    for (const [key, value] of Object.entries(filters.value)) if (value) params.set(key, value)
    const response = await apiFetch(`/api/moderation/reports?${params}`)
    if (turn !== latest) return
    communes.value = Array.isArray(response?.communes) ? response.communes : []
    items.value = Array.isArray(response?.data) ? response.data : []
    total.value = response?.pagination?.total ?? items.value.length

    // La page n'existe plus (des signalements ont été supprimés ailleurs) : revenir à la dernière.
    const lastPage = Math.max(Math.ceil(total.value / PAGE_SIZE), 1)
    if (page.value > lastPage) {
      page.value = lastPage
      await load()
    }
  } catch (err: any) {
    if (turn !== latest) return
    // Garder l'ancienne liste la ferait passer pour le résultat du filtre affiché.
    items.value = []
    total.value = 0
    error.value = err.message ?? 'Chargement impossible'
  } finally {
    if (turn === latest) loading.value = false
  }
}

const filterBy = (next: ModerationFilter) => {
  filters.value = next
  void goTo(1)
}

const goTo = async (next: number) => {
  page.value = next
  await load()
  if (list.value) list.value.scrollTop = 0
}

const ask = (item: ModerationItem, action: ModerationAction) => {
  reason.value = ''
  pending.value = { item, action }
}

const apply = async () => {
  if (!pending.value || !ready.value) return

  const { item, action } = pending.value
  submitting.value = true

  try {
    await apiFetch(`/api/moderation/reports/${item.id}/${MODERATION_COPY[action].path}`, {
      method: 'POST',
      body: { reason: reason.value.trim() },
    })

    toast.success(MODERATION_COPY[action].done)
    pending.value = null
    await load()
  } catch (err: any) {
    toast.error(err.message ?? 'Le geste a échoué.')
  } finally {
    submitting.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="font-ui flex min-h-0 flex-1 flex-col bg-canvas">
    <AdminPageHeader />

    <div ref="list" class="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-7 py-[22px]">
      <p class="max-w-3xl flex-none text-[13px] leading-[1.5] text-muted">
        Ces communes n’ont pas d’équipe municipale : personne sur place ne peut retirer un contenu.
        Une photo porte souvent ce qu’elle ne devrait pas — une plaque, une devanture, un visage.
        Chaque geste est enregistré avec son motif.
      </p>

      <ModerationFilters :model-value="filters" :communes="communes" @update:model-value="filterBy" />

      <div
        v-if="error"
        class="flex-none rounded-[14px] border border-[#F3C9C9] bg-status-danger-bg px-[18px] py-4 text-sm text-status-danger"
      >
        {{ error }}
      </div>

      <div v-if="loading" class="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <AppSkeleton v-for="i in 8" :key="i" class="h-[110px] rounded-[12px]" />
      </div>

      <div
        v-else-if="items.length === 0 && !error"
        class="flex flex-col items-center gap-2 rounded-[14px] border border-line bg-white px-6 py-12 text-center"
      >
        <AppIcon name="ShieldCheck" :size="22" :stroke-width="1.6" class="text-neutral-400" />
        <p class="text-sm font-semibold text-ink">{{ filtered ? 'Aucun signalement ne correspond' : 'Rien à modérer' }}</p>
        <p v-if="filtered" class="text-[13px] leading-[1.5] text-muted">Changez de commune ou élargissez la période.</p>
        <p v-else class="max-w-md text-[13px] leading-[1.5] text-muted">
          Aucune commune n’est ouverte au public pour le moment, ou aucune n’a encore reçu de
          signalement.
        </p>
      </div>

      <div v-else class="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <ModerationCard
          v-for="item in items"
          :key="item.id"
          :item="item"
          :busy="submitting"
          @remove-photo="ask(item, 'photo')"
          @retract="ask(item, 'retract')"
          @restore="ask(item, 'restore')"
          @open="zoomed = item"
        />
      </div>
    </div>

    <ListPager
      v-if="total > PAGE_SIZE"
      :page="page"
      :page-size="PAGE_SIZE"
      :total="total"
      :busy="loading"
      item-label="signalements"
      @change="goTo"
    />

    <!-- La photo agrandie : un clic n'importe où, ou Échap, la referme. -->
    <div
      v-if="zoomed?.photo_url"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
      role="dialog"
      aria-modal="true"
      :aria-label="zoomed.title"
      tabindex="-1"
      @click="zoomed = null"
      @keydown.esc="zoomed = null"
    >
      <figure class="flex max-h-full max-w-3xl flex-col items-center gap-3">
        <img
          :src="zoomed.photo_url"
          :alt="zoomed.title"
          class="max-h-[80vh] max-w-full rounded-[10px] object-contain"
        />
        <figcaption class="text-center text-[13px] text-white/90">{{ zoomed.title }}</figcaption>
      </figure>
    </div>

    <AppModal
      v-if="pending && copy"
      :open="true"
      :title="copy.title(pending.item)"
      :description="copy.body"
      :confirm-text="copy.confirm"
      :confirm-variant="copy.tone"
      :loading="submitting"
      @confirm="apply"
      @cancel="pending = null"
      @close="pending = null"
    >
      <label class="mt-4 flex flex-col gap-1.5">
        <span class="text-[13px] font-medium text-neutral-700">
          Motif — conservé dans le journal d’audit
        </span>
        <input
          v-model="reason"
          type="text"
          autocomplete="off"
          placeholder="Plaque d’immatriculation lisible"
          class="rounded-ds border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-primary"
        />
      </label>
      <p v-if="!ready" class="mt-2 text-xs text-muted">
        Sans motif, le geste ne peut être ni expliqué ni contesté plus tard.
      </p>
    </AppModal>
  </div>
</template>
