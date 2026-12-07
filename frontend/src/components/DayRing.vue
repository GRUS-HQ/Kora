<script setup lang="ts">
/**
 * Segmented ring. One arc per tracked metric; an arc lights up in its own
 * colour when that metric has a value. Purely visual (reads props only).
 */
import { computed } from "vue";

const props = withDefaults(
	defineProps<{
		segments: { key: string; color: string; filled: boolean }[];
		size?: number;
		strokeWidth?: number;
		intro?: boolean;
	}>(),
	{ size: 112, strokeWidth: 9, intro: false },
);

const RADIUS = 44;
const CIRC = 2 * Math.PI * RADIUS;

const arc = computed(() => {
	const per = CIRC / Math.max(props.segments.length, 1);
	// Round caps add strokeWidth/2 on each end, so the gap must exceed strokeWidth.
	const gap = props.strokeWidth + 4;
	return { per, gap, len: Math.max(per - gap, 1) };
});
</script>

<template>
  <div class="relative shrink-0" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg viewBox="0 0 100 100" class="block size-full" aria-hidden="true" focusable="false">
      <g transform="rotate(-90 50 50)" fill="none" :stroke-width="strokeWidth" stroke-linecap="round">
        <circle
          v-for="(s, i) in segments"
          :key="s.key"
          cx="50"
          cy="50"
          :r="RADIUS"
          :stroke-dasharray="`${arc.len} ${CIRC - arc.len}`"
          :stroke-dashoffset="-(i * arc.per + arc.gap / 2)"
          :class="intro ? 'ring-intro' : ''"
          :style="{ stroke: s.filled ? s.color : 'var(--line)', transition: 'stroke 0.3s', '--i': i }"
        />
      </g>
    </svg>
    <div class="absolute inset-0 grid place-items-center">
      <slot />
    </div>
  </div>
</template>
