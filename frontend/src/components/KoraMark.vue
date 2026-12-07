<script setup lang="ts">
/** Brand mark: the same seven-arc ring used in the daily log, fully lit. */
import DayRing from "./DayRing.vue";
import { METRIC_COLORS } from "../metrics";

withDefaults(defineProps<{ size?: number }>(), { size: 32 });
const segments = METRIC_COLORS.map((color, i) => ({ key: String(i), color, filled: true }));
</script>

<template>
  <DayRing :segments="segments" :size="size" :stroke-width="13" />
</template>
