import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquantes. ' +
    'Copie client/.env.example vers client/.env et renseigne tes valeurs.'
  )
}

import { isPlatformHost } from './platform'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    // Sur l'espace Plateforme, la session ne survit pas à la fermeture de l'onglet.
    ...(isPlatformHost() ? { storage: window.sessionStorage } : {}),
    detectSessionInUrl: true,
  },
})
