<script setup lang="ts">
import { ref } from "vue";

defineProps<{
	title: string;
	subtitle?: string;
}>();

const open = ref(true);
</script>

<template>
  <section class="bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-sm">
    <header class="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
      <div>
        <h2 class="font-semibold text-neutral-900 dark:text-neutral-100">{{ title }}</h2>
        <p v-if="subtitle" class="text-xs text-neutral-500 mt-0.5">{{ subtitle }}</p>
      </div>
      <button
        class="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition text-lg leading-none px-1"
        :aria-label="open ? 'Collapse' : 'Expand'"
        :aria-expanded="open"
        @click="open = !open"
      >
        {{ open ? "−" : "+" }}
      </button>
    </header>
    <div v-show="open" class="px-5 pb-5">
      <slot />
    </div>
  </section>
</template>
