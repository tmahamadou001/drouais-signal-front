<script setup lang="ts">
/** Dit, sur chaque écran d'une commune, qu'on n'y est pas chez soi. Il ne se ferme pas. */
import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useTenantStore } from '@/stores/tenant'
import { platformUrl } from '@/lib/platform'
import AppIcon from '@/components/AppIcon.vue'

const auth = useAuthStore()
const tenant = useTenantStore()

const city = computed(() => tenant.config?.city_name || tenant.name)
</script>

<template>
  <div
    v-if="auth.isSuperAdmin"
    role="status"
    class="font-ui flex flex-none flex-wrap items-center gap-x-3 gap-y-1 bg-amber-400 px-4 py-2 text-[13px] font-semibold text-neutral-900"
  >
    <AppIcon name="ShieldAlert" :size="16" class="flex-none" />
    <span>Vous intervenez à {{ city }} en tant que super administrateur.</span>
    <a :href="platformUrl('/collectivites')" class="ml-auto underline">Retour à la Plateforme</a>
  </div>
</template>
