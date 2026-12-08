import type { RouteRecordRaw } from 'vue-router'
import { platformUrl } from '@/lib/platform'

/**
 * Les écrans partis sur la Plateforme. Les anciennes adresses — favoris, historique — y renvoient.
 *
 * Réservées au super-administrateur comme avant : le garde général passe d'abord, et ramène les autres
 * à leurs signalements sans leur révéler où ces écrans sont partis.
 */
const MOVED = { prospects: '/prospects', moderation: '/moderation', plateforme: '/collectivites', audit: '/audit' }

export const movedRoutes: RouteRecordRaw[] = Object.entries(MOVED).map(([from, to]) => ({
  path: from,
  meta: { requiresSuperAdmin: true },
  component: { render: () => null },
  beforeEnter: () => {
    window.location.assign(platformUrl(to))
    return false
  },
}))
