<script setup lang="ts">
/**
 * La double authentification du super-administrateur.
 *
 * Trois situations : aucun appareil (en enregistrer un), un appareil mais pas encore de code
 * (le saisir), code saisi (gérer les appareils). L'API décide ; cet écran ne fait que suivre.
 */
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { authApi, AuthApiError, type MfaStatus } from '@/lib/authApi'
import AuthShell from '@/components/auth/AuthShell.vue'
import SecondFactorChallenge from '@/components/auth/SecondFactorChallenge.vue'
import SecondFactorEnroll from '@/components/auth/SecondFactorEnroll.vue'
import SecondFactorDevices from '@/components/auth/SecondFactorDevices.vue'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const status = ref<MfaStatus | null>(null)
const error = ref<string | null>(null)
const adding = ref(false)

/** Comme à la connexion : une valeur venue de l'URL ne mène qu'à l'administration. */
const target = computed(() => {
  const redirect = route.query.redirect
  return typeof redirect === 'string' && redirect.startsWith('/admin') ? redirect : '/admin'
})

const step = computed(() => {
  if (!status.value) return 'loading'
  if (status.value.factors.length === 0) return 'enroll'
  return status.value.verified ? 'manage' : 'challenge'
})

const message = (err: unknown) =>
  err instanceof AuthApiError ? err.message : 'Une erreur est survenue. Vérifiez votre connexion.'

async function load() {
  try {
    status.value = await authApi.mfaStatus(auth.accessToken!)
  } catch (err) {
    error.value = message(err)
  }
}

onMounted(load)

/** Après le code de connexion, on reprend où l'on allait. */
async function onChallenge(tokens: { access_token: string; refresh_token: string }) {
  await auth.completeSecondFactor(tokens)
  await router.replace(target.value)
}

/** Après un enregistrement, on reste : c'est le moment de proposer le second appareil. */
async function onEnrolled(tokens: { access_token: string; refresh_token: string }) {
  await auth.completeSecondFactor(tokens)
  adding.value = false
  await load()
}

async function remove(factorId: string) {
  error.value = null
  try {
    await authApi.mfaRemove(auth.accessToken!, factorId)
  } catch (err) {
    error.value = message(err)
  }
  await load()
}
</script>

<template>
  <AuthShell>
    <div class="flex flex-col gap-[7px]">
      <h1 class="text-[26px] font-bold leading-[1.2] tracking-[-0.01em] text-brand-900">Double authentification</h1>
      <p class="text-[15px] leading-[1.5] text-muted">
        Les droits de super administrateur demandent un code en plus du mot de passe.
      </p>
    </div>

    <p v-if="error" role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
      {{ error }}
    </p>

    <p v-if="step === 'loading' && !error" class="text-sm text-muted">Chargement…</p>

    <SecondFactorChallenge
      v-else-if="step === 'challenge'"
      :access-token="auth.accessToken!"
      :factors="status!.factors"
      @verified="onChallenge"
    />

    <SecondFactorEnroll v-else-if="step === 'enroll'" :access-token="auth.accessToken!" @enrolled="onEnrolled" />

    <template v-else-if="step === 'manage'">
      <SecondFactorDevices :factors="status!.factors" :can-remove-last="!status!.required" @remove="remove" />

      <p v-if="status!.factors.length === 1" class="rounded-xl bg-amber-50 px-4 py-3 text-[13px] leading-[1.5] text-amber-900">
        Enregistrez un second appareil : si celui-ci est perdu, c’est lui qui vous évitera d’être bloqué.
      </p>

      <SecondFactorEnroll v-if="adding" :access-token="auth.accessToken!" @enrolled="onEnrolled" />
      <button v-else type="button" class="self-start text-sm font-semibold text-brand-700" data-testid="add-device" @click="adding = true">
        Ajouter un appareil
      </button>

      <router-link
        :to="target"
        class="flex h-[50px] items-center justify-center rounded-xl bg-brand-700 text-[15px] font-semibold text-white hover:bg-brand-800"
      >
        Continuer vers l’administration
      </router-link>
    </template>

    <button type="button" class="self-center text-[13px] font-semibold text-muted hover:underline" @click="auth.signOut()">
      Se déconnecter
    </button>
  </AuthShell>
</template>
