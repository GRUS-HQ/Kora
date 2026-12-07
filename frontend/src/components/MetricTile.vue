<script setup lang="ts">
import AppIcon from "./AppIcon.vue";

defineProps<{
	label: string;
	icon: string;
	accent: string;
	unit?: string;
	filled?: boolean;
}>();
</script>

<template>
  <label class="tile" :data-filled="filled ? 'true' : 'false'" :style="{ '--accent': accent }">
    <span class="tile-head">
      <span class="tile-icon"><AppIcon :name="icon" :size="17" /></span>
      <span class="tile-label">{{ label }}</span>
    </span>
    <span class="tile-body">
      <slot />
      <span v-if="unit" class="tile-unit">{{ unit }}</span>
    </span>
  </label>
</template>
