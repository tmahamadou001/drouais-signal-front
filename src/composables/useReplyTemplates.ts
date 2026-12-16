import { computed, ref } from 'vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'

/** `citizen`: a private reply to one resident. `public`: a town hall update everyone reads (migration 057). */
export type TemplateAudience = 'citizen' | 'public'

export interface ReplyTemplate {
  id: string
  title: string
  body: string
  audience: TemplateAudience
  updatedAt: string
}

// One list for the pickers and the management page, loaded once.
const templates = ref<ReplyTemplate[]>([])
const loaded = ref(false)
const loading = ref(false)

export function useReplyTemplates() {
  const { apiFetch } = useApi()
  const toast = useToast()

  const reason = (err: unknown, fallback: string) => {
    const message = (err as { message?: string })?.message
    return message && message !== 'Failed to fetch' ? message : fallback
  }

  const citizenTemplates = computed(() => templates.value.filter((t) => (t.audience ?? 'citizen') === 'citizen'))
  const publicTemplates = computed(() => templates.value.filter((t) => t.audience === 'public'))

  async function load(force = false) {
    if ((loaded.value && !force) || loading.value) return
    loading.value = true
    try {
      const res = await apiFetch<{ data: ReplyTemplate[] }>('/api/reply-templates?audience=all')
      templates.value = res.data
      loaded.value = true
    } catch {
      // The pickers stay empty: typing by hand still works.
    } finally {
      loading.value = false
    }
  }

  async function save(input: { title: string; body: string; audience: TemplateAudience }, id?: string): Promise<boolean> {
    try {
      await apiFetch(id ? `/api/reply-templates/${id}` : '/api/reply-templates', {
        method: id ? 'PATCH' : 'POST',
        body: input,
      })
      await load(true)
      toast.success(id ? 'Modèle modifié' : 'Modèle créé')
      return true
    } catch (err) {
      toast.error('Enregistrement impossible', reason(err, 'Réessayez dans un instant.'))
      return false
    }
  }

  async function remove(id: string): Promise<boolean> {
    try {
      await apiFetch(`/api/reply-templates/${id}`, { method: 'DELETE' })
      templates.value = templates.value.filter((template) => template.id !== id)
      toast.success('Modèle supprimé')
      return true
    } catch (err) {
      toast.error('Suppression impossible', reason(err, 'Réessayez dans un instant.'))
      return false
    }
  }

  return { templates, citizenTemplates, publicTemplates, loading, load, save, remove }
}
