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

type Place = Pick<Location, 'protocol' | 'hostname' | 'port'>

const origin = (place: Place, hostname: string) =>
  `${place.protocol}//${hostname}${place.port ? `:${place.port}` : ''}`

/** L'adresse d'un écran de la Plateforme, vue d'une commune. Aucun jeton n'y voyage : on s'y reconnecte. */
export function platformUrl(path = '/', place: Place = window.location): string {
  const parts = place.hostname.split('.')
  const hostname = parts.length >= 3
    ? [PLATFORM_SLUG, ...parts.slice(1)].join('.')
    : `${PLATFORM_SLUG}.localhost`

  return `${origin(place, hostname)}${path}`
}

/** Le back-office d'une commune, vu de la Plateforme. En local il n'y en a qu'un, sur `localhost`. */
export function communeUrl(slug: string, place: Place = window.location): string {
  const parts = place.hostname.split('.')
  const hostname = parts.length >= 3 ? [slug, ...parts.slice(1)].join('.') : 'localhost'

  return `${origin(place, hostname)}/admin`
}
