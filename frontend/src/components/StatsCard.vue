<script setup lang="ts">
import { computed, ref } from "vue";
import { api, type StatsSummary } from "../api";
import { t } from "../i18n";
import SectionCard from "./SectionCard.vue";

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}
function daysAgo(n: number): string {
	return isoDate(new Date(Date.now() - n * 86_400_000));
}

const days = ref<7 | 30>(7);
const stats = ref<StatsSummary | null>(null);
const loading = ref(false);
const error = ref(false);

async function load() {
	loading.value = true;
	error.value = false;
	try {
		stats.value = await api.get<StatsSummary>(
			`/stats/summary?from=${daysAgo(days.value - 1)}&to=${isoDate(new Date())}`,
		);
	} catch {
		error.value = true;
	} finally {
		loading.value = false;
	}
}

const rows = computed(() => {
	const s = stats.value;
	if (!s) return [];
	const fmt = (v: number | null, suffix = "") =>
		v === null ? "—" : `${v}${suffix}`;
	const d = s.daily_logs;
	const w = s.weight;
	return [
		{ label: t("daysLogged"), value: String(d.days_logged) },
		{ label: t("avgSleep"), value: fmt(d.avg_sleep_hours, " h") },
		{ label: t("totalWater"), value: fmt(d.total_water_ml, " ml") },
		{ label: t("totalSteps"), value: fmt(d.total_steps) },
		{ label: t("totalExercise"), value: fmt(d.total_exercise_min, " min") },
		{ label: t("totalStudy"), value: fmt(d.total_study_min, " min") },
		{ label: t("totalScreen"), value: fmt(d.total_screen_hours, " h") },
		{ label: t("junkDays"), value: String(d.junk_days) },
		{ label: t("latestWeight"), value: fmt(w.latest_kg, " kg") },
		{ label: t("minWeight"), value: fmt(w.min_kg, " kg") },
		{ label: t("maxWeight"), value: fmt(w.max_kg, " kg") },
		{ label: t("avgWeight"), value: fmt(w.avg_kg, " kg") },
		{ label: t("weightChange"), value: fmt(w.change_kg, " kg") },
	];
});

void load();
</script>

<template>
  <SectionCard :title="t('stats')">
      <div class="space-y-4">
        <div class="flex gap-2">
          <button
            v-for="d in [7, 30] as const"
            :key="d"
            class="text-xs px-3 py-1.5 rounded-full border transition"
            :class="
              days === d
                ? 'bg-teal-600 border-teal-600 text-white'
                : 'border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700'
            "
            @click="days = d; load()"
          >
            {{ d === 7 ? t("period7") : t("period30") }}
          </button>
          <button
            class="ml-auto text-xs px-3 py-1.5 rounded-full border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition disabled:opacity-50"
            :disabled="loading"
            :aria-label="t('refresh')"
            :title="t('refresh')"
            @click="load"
          >
            ↻
          </button>
        </div>

        <div v-if="loading" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <div v-for="i in 13" :key="i" class="h-16 rounded-xl bg-neutral-100 dark:bg-neutral-700 animate-pulse" />
        </div>
        <p v-else-if="error" class="text-sm text-red-600">{{ t("loadError") }}</p>
        <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <div
            v-for="row in rows"
            :key="row.label"
            class="rounded-xl bg-neutral-50 dark:bg-neutral-700/50 border border-neutral-100 dark:border-neutral-700 px-3 py-2.5"
          >
            <div class="text-[11px] uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              {{ row.label }}
            </div>
            <div class="mt-0.5 font-semibold text-neutral-900 dark:text-neutral-100">
              {{ row.value }}
            </div>
          </div>
        </div>
      </div>
  </SectionCard>
</template>
