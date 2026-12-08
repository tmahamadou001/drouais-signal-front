import type { RouteRecordRaw } from 'vue-router'
import { routes } from './routes'

/**
 * Les routes de l'espace Plateforme. Les écrans d'une commune n'y existent pas : on ne les
 * masque pas, ils ne sont pas déclarés.
 */
// Ni « mot de passe oublié » ni `set-password` : un super-administrateur ne se réinitialise pas par e-mail.
const SHARED = ['auth', 'second-factor']

const screen = (path: string, name: string, component: RouteRecordRaw['component'], title: string, subtitle: string) =>
  ({ path, name, component, meta: { title, subtitle } }) as RouteRecordRaw

export const platformRoutes: RouteRecordRaw[] = [
  // `tenantless` : aucune de ces pages n'appartient à une commune.
  ...routes
    .filter((route) => SHARED.includes(String(route.name)))
    .map((route) => ({ ...route, meta: { ...route.meta, tenantless: true } }) as RouteRecordRaw),
  {
    path: '/',
    component: () => import('@/layouts/PlatformLayout.vue'),
    meta: { requiresAuth: true, tenantless: true },
    redirect: '/collectivites',
    children: [
      screen('collectivites', 'AdminPlatform', () => import('@/pages/admin/PlatformAdminView.vue'), 'Collectivités', 'Toutes les collectivités'),
      screen('prospects', 'AdminProspects', () => import('@/pages/admin/ProspectsAdminView.vue'), 'Communes sans mairie', 'Silencieuses, ouvertes au public, et liste d’attente'),
      screen('moderation', 'AdminModeration', () => import('@/pages/admin/ModerationAdminView.vue'), 'Modération', 'Ce qui est publié dans les communes sans mairie'),
      screen('audit', 'AdminAudit', () => import('@/pages/admin/AuditLogsAdminView.vue'), 'Logs d’audit', 'Toutes les actions critiques'),
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
