<script setup lang="ts">
/** Les six chiffres de l'application d'authentification, pour un appareil donné. */
import { ref, computed } from 'vue'
import { authApi, AuthApiError } from '@/lib/authApi'
import AuthField from '@/components/auth/AuthField.vue'

const props = defineProps<{ accessToken: string; factorId: string; submitLabel?: string }>()
const emit = defineEmits<{ verified: [session: { access_token: string; refresh_token: string }] }>()

const code = ref('')
const sending = ref(false)
const error = ref<string | null>(null)

/** Les applications affichent « 123 456 » : l'espace ne doit pas faire échouer la saisie. */
const digits = computed(() => code.value.replace(/\s/g, ''))
const complete = computed(() => /^\d{6}$/.test(digits.value))

async function submit() {
  if (!complete.value || sending.value) return
  sending.value = true
  error.value = null

  try {
    const { session } = await authApi.mfaVerify(props.accessToken, props.factorId, digits.value)
    emit('verified', session)
  } catch (err) {
    error.value = err instanceof AuthApiError ? err.message : 'Vérification impossible. Vérifiez votre connexion.'
    code.value = ''
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form class="flex flex-col gap-4" @submit.prevent="submit">
    <AuthField
      id="mfa-code"
      v-model="code"
      label="CODE À 6 CHIFFRES"
      icon="KeyRound"
      type="text"
      autocomplete="one-time-code"
      placeholder="123456"
    />

    <p v-if="error" role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
      {{ error }}
    </p>

    <button
      type="submit"
      :disabled="!complete || sending"
      class="flex h-[50px] items-center justify-center rounded-xl bg-brand-700 text-[15px] font-semibold text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {{ sending ? 'Vérification…' : (submitLabel ?? 'Vérifier') }}
    </button>
  </form>
</template>
