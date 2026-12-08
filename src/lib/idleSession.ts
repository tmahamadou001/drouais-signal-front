/**
 * La déconnexion après inactivité, sur l'espace Plateforme.
 *
 * L'heure du dernier geste est écrite, pas seulement tenue par un minuteur : un ordinateur
 * en veille arrête les minuteurs, et un onglet rechargé les repart de zéro.
 */
export const IDLE_LIMIT_MS = 30 * 60 * 1000
const KEY = 'platform-last-activity'

export const touch = (storage: Storage, now = Date.now()) => storage.setItem(KEY, String(now))

export const forget = (storage: Storage) => storage.removeItem(KEY)

export function isExpired(storage: Storage, now = Date.now()): boolean {
  const last = Number(storage.getItem(KEY))
  return last > 0 && now - last >= IDLE_LIMIT_MS
}
