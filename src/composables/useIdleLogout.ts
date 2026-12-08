import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { forget, isExpired, touch } from '@/lib/idleSession'

const EVENTS = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'] as const
const CHECK_EVERY_MS = 30_000

/** Déconnecte après 30 minutes sans geste. À monter une fois, à la racine de l'application. */
export function useIdleLogout() {
  const auth = useAuthStore()
  let timer: number | undefined

  function check(): boolean {
    if (!auth.isAuthenticated || !isExpired(sessionStorage)) return false
    forget(sessionStorage)
    void auth.signOut()
    return true
  }

  // Vérifier **avant** de noter le geste : le premier clic au retour d'une absence ne la remet pas à zéro.
  function onActivity() {
    if (!check() && auth.isAuthenticated) touch(sessionStorage)
  }

  watch(
    () => auth.isAuthenticated,
    (signedIn, wasSignedIn) => {
      if (signedIn) {
        if (!check()) touch(sessionStorage)
      } else if (wasSignedIn) {
        forget(sessionStorage)
      }
    },
    { immediate: true },
  )

  onMounted(() => {
    for (const name of EVENTS) window.addEventListener(name, onActivity, true)
    timer = window.setInterval(check, CHECK_EVERY_MS)
  })

  onBeforeUnmount(() => {
    for (const name of EVENTS) window.removeEventListener(name, onActivity, true)
    window.clearInterval(timer)
  })
}
