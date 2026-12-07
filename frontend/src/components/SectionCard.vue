<script setup lang="ts">
import { ref, useId } from "vue";
import AppIcon from "./AppIcon.vue";

defineProps<{
	title: string;
	subtitle?: string;
}>();

const open = ref(true);
const bodyId = useId();
</script>

<template>
  <section class="card">
    <header class="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6" :class="open ? 'pb-4' : 'pb-5'">
      <div class="min-w-0">
        <h2 class="font-display text-lg font-semibold leading-snug tracking-tight text-ink">{{ title }}</h2>
        <p v-if="subtitle" class="mt-0.5 max-w-prose text-sm text-ink-2">{{ subtitle }}</p>
      </div>
      <button
        class="-mr-1.5 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-ink-3 transition hover:bg-sunken hover:text-ink"
        :aria-label="open ? 'Collapse' : 'Expand'"
        :aria-expanded="open"
        :aria-controls="bodyId"
        @click="open = !open"
      >
        <AppIcon name="chevron" :size="18" class="transition-transform duration-200" :class="open ? 'rotate-180' : ''" />
      </button>
    </header>
    <div v-show="open" :id="bodyId" class="px-5 pb-5 sm:px-6 sm:pb-6">
      <slot />
    </div>
  </section>
</template>
