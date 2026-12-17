import { onMounted, onBeforeUnmount } from 'vue'

/** Calls `refresh` when the tab or window comes back to the foreground: a signal, not a timer. */
export function useRefreshOnReturn(refresh: () => void) {
  function onReturn() {
    if (document.visibilityState === 'visible') refresh()
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onReturn)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onReturn)
    window.removeEventListener('focus', onReturn)
  })
}
