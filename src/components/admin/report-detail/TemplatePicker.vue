<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { ReplyTemplate } from '@/composables/useReplyTemplates'

/** Inserts a template into a composer; the agent rereads before sending. Hidden when there is none. */
defineProps<{ templates: ReplyTemplate[] }>()
const emit = defineEmits<{ pick: [body: string] }>()
const open = ref(false)

function pick(body: string) {
  emit('pick', body)
  open.value = false
}
</script>

<template>
  <div v-if="templates.length > 0" class="relative flex-none">
    <button
      type="button"
      class="flex items-center gap-1.5 text-xs font-semibold leading-none text-brand-700"
      data-testid="open-templates" @click="open = !open"
    >
      <AppIcon name="MessageSquareText" :size="14" :stroke-width="1.75" />
      Modèles
    </button>
    <div
      v-if="open"
      class="absolute bottom-full left-0 z-10 mb-2 flex max-h-[260px] w-[280px] flex-col overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-ds-lg"
      role="listbox"
    >
      <button
        v-for="template in templates" :key="template.id" type="button" role="option"
        class="flex flex-col gap-0.5 px-3 py-2 text-left hover:bg-canvas" :data-testid="`template-${template.id}`"
        @click="pick(template.body)"
      >
        <span class="text-[13px] font-semibold text-ink">{{ template.title }}</span>
        <span class="line-clamp-2 text-[11px] leading-[1.4] text-muted">{{ template.body }}</span>
      </button>
    </div>
  </div>
</template>
