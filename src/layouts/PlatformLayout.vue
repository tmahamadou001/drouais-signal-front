<script setup lang="ts">
/**
 * La coque de l'espace Plateforme. Une couleur à part, pour qu'on ne la confonde pas avec le
 * back-office d'une commune ; ni temps réel, ni compteur, ni rien qui suppose une commune.
 */
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AppIcon from '@/components/AppIcon.vue'
import BrandWordmark from '@/components/BrandWordmark.vue'
import ToastHost from '@/components/ui/ToastHost.vue'

const auth = useAuthStore()
const route = useRoute()

const items = [
  { label: 'Collectivités', icon: 'Globe', to: '/collectivites' },
  { label: 'Prospects', icon: 'Handshake', to: '/prospects' },
  { label: 'Modération', icon: 'ShieldAlert', to: '/moderation' },
  { label: 'Logs d’audit', icon: 'ScrollText', to: '/audit' },
  { label: 'Double authentification', icon: 'ShieldCheck', to: '/double-authentification' },
]
</script>

<template>
  <div class="flex h-screen flex-col overflow-hidden bg-canvas md:flex-row">
    <aside class="font-ui flex flex-none gap-1 bg-neutral-900 px-3 py-3 md:w-[248px] md:flex-col md:py-5">
      <div class="hidden flex-col gap-1.5 px-3 pb-6 md:flex">
        <BrandWordmark :height="18" tone="white" />
        <div class="text-[11px] font-bold tracking-[0.12em] text-amber-400">VIGIE · PLATEFORME</div>
      </div>

      <nav class="flex min-w-0 flex-1 gap-1 overflow-auto md:flex-col">
        <RouterLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          :aria-label="item.label"
          class="flex h-10 flex-none items-center gap-[11px] rounded-[10px] px-3 transition-colors"
          :class="route.path === item.to ? 'bg-white/[0.14] text-white' : 'text-neutral-300 hover:bg-white/[0.07]'"
        >
          <AppIcon :name="item.icon" :size="18" />
          <span class="hidden text-sm font-medium leading-none md:inline">{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="flex flex-none items-center gap-2 md:border-t md:border-white/10 md:px-2 md:pt-3">
        <span class="hidden min-w-0 flex-1 truncate text-[13px] font-semibold text-white md:block">
          {{ auth.user?.email }}
        </span>
        <button
          type="button"
          class="rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white"
          title="Se déconnecter"
          aria-label="Se déconnecter"
          @click="auth.signOut()"
        >
          <AppIcon name="LogOut" :size="17" />
        </button>
      </div>
    </aside>

    <main class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <RouterView />
    </main>

    <ToastHost />
  </div>
</template>
