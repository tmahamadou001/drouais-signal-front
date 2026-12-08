<script setup lang="ts">
/** Enregistrer un appareil : le nommer, scanner le QR code, prouver avec un premier code. */
import { ref } from 'vue'
import { authApi, AuthApiError, type MfaEnrollment } from '@/lib/authApi'
import { qrImageSource } from '@/lib/qrCode'
import AuthField from '@/components/auth/AuthField.vue'
import SecondFactorCode from '@/components/auth/SecondFactorCode.vue'

const props = defineProps<{ accessToken: string }>()
defineEmits<{ enrolled: [session: { access_token: string; refresh_token: string }] }>()

const name = ref('')
const enrollment = ref<MfaEnrollment | null>(null)
const sending = ref(false)
const error = ref<string | null>(null)

async function start() {
  if (!name.value.trim() || sending.value) return
  sending.value = true
  error.value = null

  try {
    enrollment.value = await authApi.mfaEnroll(props.accessToken, name.value.trim())
  } catch (err) {
    error.value = err instanceof AuthApiError ? err.message : 'Enregistrement impossible. Vérifiez votre connexion.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form v-if="!enrollment" class="flex flex-col gap-4" @submit.prevent="start">
    <AuthField
      id="device-name"
      v-model="name"
      label="NOM DE L’APPAREIL"
      icon="Smartphone"
      type="text"
      placeholder="Mon téléphone"
    />
    <p v-if="error" role="alert" class="text-[13px] text-red-700">{{ error }}</p>
    <button
      type="submit"
      :disabled="!name.trim() || sending"
      class="flex h-[50px] items-center justify-center rounded-xl bg-brand-700 text-[15px] font-semibold text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {{ sending ? 'Préparation…' : 'Afficher le QR code' }}
    </button>
  </form>

  <div v-else class="flex flex-col gap-4">
    <p class="text-[14px] leading-[1.5] text-muted">
      Scannez ce code avec une application d’authentification (Mots de passe d’Apple, Google Authenticator,
      1Password…), puis saisissez les six chiffres qu’elle affiche.
    </p>
    <img
      :src="qrImageSource(enrollment.qrCode)"
      alt="QR code à scanner avec l’application d’authentification"
      class="mx-auto h-48 w-48 rounded-xl border border-line bg-white p-2"
    />
    <p class="text-center text-[12px] leading-[1.6] text-muted">
      Impossible de scanner ? Saisissez cette clé à la main :<br />
      <code class="select-all break-all font-semibold text-ink">{{ enrollment.secret }}</code>
    </p>
    <SecondFactorCode
      :access-token="accessToken"
      :factor-id="enrollment.factorId"
      submit-label="Enregistrer cet appareil"
      @verified="$emit('enrolled', $event)"
    />
  </div>
</template>
