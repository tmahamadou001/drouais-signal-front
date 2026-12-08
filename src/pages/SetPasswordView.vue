<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useTenantStore } from '@/stores/tenant'
import { useAuthStore } from '@/stores/auth'
import AppIcon from '@/components/AppIcon.vue'
import SecondFactorChallenge from '@/components/auth/SecondFactorChallenge.vue'

const router = useRouter()
const tenantStore = useTenantStore()
const authStore = useAuthStore()

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

const status = ref<'loading' | 'form' | 'success' | 'error'>('loading')
const errorMessage = ref('')
const accessToken = ref<string | null>(null)

const password = ref('')
const passwordConfirm = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const formError = ref<string | null>(null)
/** Un compte super-administrateur : un lien reçu par e-mail ne suffit pas à changer son mot de passe. */
const needsCode = ref(false)

const INVALID_LINK =
  'Lien invalide ou expiré. Contactez votre administrateur pour recevoir un nouvel email d\'invitation.'

/**
 * Deux formes de lien, et c'est volontaire.
 *
 * **La nôtre** — `/set-password?token=…&type=invite` — est celle que nos
 * e-mails portent désormais : l'adresse est sur le sous-domaine de la commune,
 * le nom de notre fournisseur d'authentification n'y apparaît pas, et c'est
 * l'API qui échange le jeton contre une session.
 *
 * **Celle de Supabase** — `#access_token=…&type=invite` — est ce que produisait
 * sa redirection. Elle est conservée parce que des liens émis avant ce
 * changement sont encore valables dans des boîtes mail, et qu'un agent qui
 * clique sur l'e-mail d'hier ne doit pas tomber sur une erreur. À retirer
 * lorsque le dernier aura expiré.
 */
onMounted(async () => {
  const query = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))

  const linkToken = query.get('token')
  const linkType = query.get('type')
  const legacyToken = hash.get('access_token')
  const legacyType = hash.get('type')

  // L'URL est nettoyée tout de suite : ni le jeton ni sa nature n'ont à rester
  // dans la barre d'adresse, dans l'historique du navigateur, ou dans le
  // `Referer` de la première requête que fera la page.
  history.replaceState(null, '', window.location.pathname)

  if (linkToken && ['invite', 'recovery'].includes(linkType ?? '')) {
    try {
      const response = await fetch(`${API_URL}/api/auth/verify-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: linkToken, type: linkType }),
      })

      if (!response.ok) throw new Error()

      const data = await response.json()
      accessToken.value = data.access_token
      status.value = 'form'
    } catch {
      errorMessage.value = INVALID_LINK
      status.value = 'error'
    }
    return
  }

  if (legacyToken && ['invite', 'recovery'].includes(legacyType ?? '')) {
    accessToken.value = legacyToken
    status.value = 'form'
    return
  }

  errorMessage.value = INVALID_LINK
  status.value = 'error'
})

function onSecondFactor(tokens: { access_token: string }) {
  accessToken.value = tokens.access_token
  needsCode.value = false
  submit()
}

async function submit() {
  formError.value = null

  if (password.value.length < 8) {
    formError.value = 'Le mot de passe doit contenir au moins 8 caractères.'
    return
  }
  if (password.value !== passwordConfirm.value) {
    formError.value = 'Les mots de passe ne correspondent pas.'
    return
  }

  submitting.value = true
  try {
    const slug = tenantStore.slug
    const response = await fetch(`${API_URL}/api/auth/set-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken.value}`,
        ...(slug ? { 'X-Tenant-Slug': slug } : {}),
      },
      body: JSON.stringify({ password: password.value }),
    })

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      if (data.error === 'mfa_required') {
        needsCode.value = true
        return
      }
      throw new Error(data.message ?? 'Une erreur est survenue.')
    }

    /**
     * Révoque la session d'invitation — l'utilisateur doit se reconnecter.
     *
     * Par l'API (`POST /api/auth/logout`), comme toute déconnexion : le
     * `signOut` du SDK appelait `/auth/v1/logout` chez Supabase depuis le
     * navigateur, et le serveur n'en savait rien — donc pas de trace, et pas
     * de révocation *globale* du jeton de rafraîchissement.
     *
     * `redirect: false` : cet écran affiche d'abord sa confirmation, puis
     * emmène lui-même vers la connexion.
     */
    await authStore.signOut({ redirect: false })

    status.value = 'success'
    setTimeout(() => router.replace('/connexion'), 2500)
  } catch (err: any) {
    formError.value = err.message ?? 'Une erreur est survenue. Veuillez réessayer.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-neutral-50 flex items-center justify-center p-4">
    <div class="w-full max-w-sm">

      <!-- Chargement -->
      <div v-if="status === 'loading'" class="text-center">
        <div class="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
      </div>

      <!-- Erreur lien invalide -->
      <div v-else-if="status === 'error'" class="text-center space-y-4">
        <div class="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
          <AppIcon name="TriangleAlert" :size="32" class="text-red-600" />
        </div>
        <h1 class="text-xl font-bold text-gray-900">Lien invalide</h1>
        <p class="text-sm text-gray-500">{{ errorMessage }}</p>
        <router-link to="/" class="inline-block mt-2 text-sm text-blue-600 hover:underline">
          Retour à l'accueil
        </router-link>
      </div>

      <!-- Succès -->
      <div v-else-if="status === 'success'" class="text-center space-y-4">
        <div class="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
          <AppIcon name="Check" :size="32" class="text-green-600" />
        </div>
        <h1 class="text-xl font-bold text-gray-900">Mot de passe créé !</h1>
        <p class="text-sm text-gray-500">Votre compte est maintenant actif. Connectez-vous pour accéder à votre espace.</p>
        <router-link
          to="/connexion"
          class="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors mt-2"
        >
          Se connecter
        </router-link>
      </div>

      <!-- Formulaire -->
      <div v-else class="bg-white border border-neutral-200 rounded-2xl p-8 shadow-sm space-y-6">
        <div class="text-center">
          <div class="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4">
            <AppIcon name="Lock" :size="24" class="text-white" />
          </div>
          <h1 class="text-xl font-bold text-gray-900">Créer votre mot de passe</h1>
          <p class="text-sm text-gray-500 mt-1">Choisissez un mot de passe pour accéder à votre espace OnSignale.</p>
        </div>

        <SecondFactorChallenge
          v-if="needsCode && accessToken"
          :access-token="accessToken"
          @verified="onSecondFactor"
        />

        <form v-else @submit.prevent="submit" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1.5">Mot de passe</label>
            <div class="relative">
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="8 caractères minimum"
                autocomplete="new-password"
                class="w-full px-3 py-2.5 pr-10 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <AppIcon v-if="showPassword" name="EyeOff" :size="16" />
                <AppIcon v-else name="Eye" :size="16" />
              </button>
            </div>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1.5">Confirmer le mot de passe</label>
            <input
              v-model="passwordConfirm"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Répétez le mot de passe"
              autocomplete="new-password"
              class="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div v-if="formError" class="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
            {{ formError }}
          </div>

          <button
            type="submit"
            :disabled="submitting || !password || !passwordConfirm"
            class="w-full py-2.5 bg-blue-600 text-white font-semibold rounded-lg text-sm hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <AppIcon v-if="submitting" name="Loader2" :size="16" class="animate-spin" />
            {{ submitting ? 'Enregistrement…' : 'Créer mon mot de passe' }}
          </button>
        </form>
      </div>

    </div>
  </div>
</template>
