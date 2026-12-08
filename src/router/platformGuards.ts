import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'
import type { AccessState } from './guards'

/**
 * Sur la Plateforme, un seul compte passe : le super-administrateur, second facteur saisi.
 *
 * Un autre compte est renvoyé à la connexion avec la raison, et y reste : l'en chasser
 * ferait une boucle, et c'est de là qu'il peut changer d'identité.
 */
export function resolvePlatformAccess(
  to: Pick<RouteLocationNormalized, 'meta' | 'fullPath'>,
  auth: AccessState
): RouteLocationRaw | undefined {
  if (to.meta.requiresAuth) {
    if (!auth.isAuthenticated) return { name: 'auth', query: { redirect: to.fullPath } }
    if (!auth.isSuperAdmin) return { name: 'auth', query: { denied: '1' } }
    if (auth.mfaRequired && !to.meta.secondFactorPage) {
      return { name: 'second-factor', query: { redirect: to.fullPath } }
    }
  }

  if (to.meta.guestOnly && auth.isSuperAdmin) return { name: 'AdminPlatform' }

  return undefined
}
