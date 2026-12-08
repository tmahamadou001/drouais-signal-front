/**
 * L'espace Plateforme : `vigie.onsignale.fr` (en local, `vigie.localhost`).
 *
 * Ce nom ne protège rien — l'API décide, partout de la même façon. Il choisit seulement
 * quels écrans l'application propose.
 */
export const PLATFORM_SLUG = 'vigie'

export function isPlatformHost(hostname: string = window.location.hostname): boolean {
  const parts = hostname.split('.')
  if (parts[0] !== PLATFORM_SLUG) return false
  return parts.length >= 3 || hostname === `${PLATFORM_SLUG}.localhost`
}

const PLATFORM_PATHS = ['/collectivites', '/prospects', '/moderation', '/audit']

/** Une valeur venue de l'URL ne mène qu'à un écran de l'espace courant. */
export function safeRedirect(value: unknown): string {
  const platform = isPlatformHost()
  const path = typeof value === 'string' ? value : ''
  const allowed = platform
    ? PLATFORM_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}?`))
    : path.startsWith('/admin')

  return allowed ? path : platform ? PLATFORM_PATHS[0]! : '/admin'
}
