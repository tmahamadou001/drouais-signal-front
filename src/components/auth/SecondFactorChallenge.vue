<script setup lang="ts">
/** Saisir le code d'un appareil déjà enregistré — avec le choix de l'appareil s'il y en a plusieurs. */
import { ref, onMounted } from 'vue'
import { authApi, AuthApiError, type MfaStatus } from '@/lib/authApi'
import SecondFactorCode from '@/components/auth/SecondFactorCode.vue'

const props = defineProps<{ accessToken: string; factors?: MfaStatus['factors'] }>()
defineEmits<{ verified: [session: { access_token: string; refresh_token: string }] }>()

const devices = ref<MfaStatus['factors']>(props.factors ?? [])
const selected = ref(devices.value[0]?.id ?? '')
const error = ref<string | null>(null)

onMounted(async () => {
  if (props.factors) return
  try {
    devices.value = (await authApi.mfaStatus(props.accessToken)).factors
    selected.value = devices.value[0]?.id ?? ''
  } catch (err) {
    error.value = err instanceof AuthApiError ? err.message : 'Vérification impossible.'
  }
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-[14px] leading-[1.5] text-muted">
      Saisissez le code affiché par votre application d’authentification.
    </p>

    <label v-if="devices.length > 1" class="flex flex-col gap-[7px] text-xs font-semibold text-muted">
      APPAREIL
      <select v-model="selected" class="h-[46px] rounded-[10px] border border-line bg-white px-3 text-sm text-ink">
        <option v-for="device in devices" :key="device.id" :value="device.id">{{ device.name }}</option>
      </select>
    </label>

    <p v-if="error" role="alert" class="text-[13px] text-red-700">{{ error }}</p>

    <SecondFactorCode
      v-if="selected"
      :key="selected"
      :access-token="accessToken"
      :factor-id="selected"
      @verified="$emit('verified', $event)"
    />
  </div>
</template>
