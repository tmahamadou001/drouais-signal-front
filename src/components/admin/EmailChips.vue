<script setup lang="ts">
/** Des adresses e-mail, une pastille chacune — le même dessin que dans Paramètres, où on les saisit. */
defineProps<{ emails: string[] }>()
</script>

<template>
  <ul class="flex flex-wrap gap-1.5">
    <li
      v-for="email in emails" :key="email" :title="email" data-testid="email-chip"
      class="max-w-[280px] truncate rounded-lg bg-brand-50 px-2 py-[5px] text-xs font-medium leading-none text-brand-900"
    >
      {{ email }}
    </li>
  </ul>
</template>
