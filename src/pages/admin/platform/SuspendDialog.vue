<script setup lang="ts">
/** Suspendre coupe une mairie entière : on recopie son nom, un clic ne suffit pas. */
import { computed, ref, watch } from 'vue'
import AppModal from '@/components/AppModal.vue'

const props = defineProps<{ name: string | null }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()

const typed = ref('')
const matches = computed(() => props.name !== null && typed.value.trim() === props.name.trim())

watch(() => props.name, () => { typed.value = '' })

function confirm() {
  if (matches.value) emit('confirm')
}
</script>

<template>
  <AppModal
    :open="name !== null"
    title="Suspendre cette collectivité"
    :description="`${name} perdra l’accès au back-office, et ses habitants ne pourront plus déposer de signalement. Les données sont conservées.`"
    confirm-text="Suspendre"
    cancel-text="Annuler"
    confirm-variant="danger"
    :confirm-disabled="!matches"
    @confirm="confirm"
    @cancel="emit('cancel')"
    @close="emit('cancel')"
  >
    <label class="mt-4 block text-sm text-neutral-600">
      Pour confirmer, recopiez <strong class="text-dark">{{ name }}</strong>
      <input
        v-model="typed"
        type="text"
        autocomplete="off"
        data-testid="suspend-name"
        class="mt-1.5 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-brand-700"
        @keyup.enter="confirm"
      />
    </label>
  </AppModal>
</template>
