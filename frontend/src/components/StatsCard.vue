<script setup lang="ts">
import { computed, ref } from "vue";
import { api, type StatsSummary } from "../api";
import { t } from "../i18n";
import SectionCard from "./SectionCard.vue";
import AppIcon from "./AppIcon.vue";

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}
function daysAgo(n: number): string {
	return isoDate(new Date(Date.now() - n * 86_400_000));
}

const PERIODS = [
	{ days: 7, labelKey: "period7" },
	{ days: 30, labelKey: "period30" },
	{ days: 90, labelKey: "periodQuarter" },
	{ days: 180, labelKey: "periodSemester" },
	{ days: 365, labelKey: "periodAnnual" },
] as const;

const days = ref<number>(7);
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
		v === null ? "·" : `${v}${suffix}`;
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

// ---- Presentation only ----
const habitColors = [
	"var(--brand)",
	"var(--m-sleep)",
	"var(--m-water)",
	"var(--m-steps)",
	"var(--m-exercise)",
	"var(--m-study)",
	"var(--m-screen)",
	"var(--m-junk)",
];
const habitRows = computed(() => rows.value.slice(0, 8));
const weightRows = computed(() => rows.value.slice(8));

/** "7.5 h" -> ["7.5", "h"] so the unit can be set smaller than the number. */
function splitValue(v: string): [string, string] {
	const i = v.indexOf(" ");
	return i === -1 ? [v, ""] : [v.slice(0, i), v.slice(i + 1)];
}

void load();
</script>

<template>
  <SectionCard :title="t('stats')">
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-3">
        <div class="segmented max-w-full overflow-x-auto" role="group" :aria-label="t('stats')">
          <button
            v-for="p in PERIODS"
            :key="p.days"
            :aria-pressed="days === p.days"
            class="whitespace-nowrap"
            @click="days = p.days; load()"
          >
            {{ t(p.labelKey) }}
          </button>
        </div>
        <button
          class="btn btn-secondary btn-sm !px-0 size-9"
          :disabled="loading"
          :aria-label="t('refresh')"
          :title="t('refresh')"
          @click="load"
        >
          <AppIcon name="refresh" :size="16" :class="loading ? 'animate-spin' : ''" />
        </button>
      </div>

      <div v-if="loading" class="space-y-3">
        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div v-for="i in 8" :key="i" class="h-[4.5rem] animate-pulse rounded-2xl bg-sunken" />
        </div>
        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div v-for="i in 5" :key="i" class="h-14 animate-pulse rounded-2xl bg-sunken" />
        </div>
      </div>
      <p v-else-if="error" role="alert" class="status status-error">
        <AppIcon name="alert" :size="16" />
        {{ t("loadError") }}
      </p>
      <div v-else class="space-y-5">
        <!-- Habits -->
        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div
            v-for="(row, i) in habitRows"
            :key="row.label"
            class="relative overflow-hidden rounded-2xl bg-sunken px-3.5 pb-3 pt-3 ring-1 ring-line"
          >
            <span class="absolute inset-y-3 left-0 w-1 rounded-r-full" :style="{ background: habitColors[i] }" aria-hidden="true" />
            <div class="text-xs font-semibold leading-tight text-ink-2">{{ row.label }}</div>
            <div class="mt-1.5 flex items-baseline gap-1">
              <span class="num font-display text-2xl font-semibold leading-none tracking-tight text-ink">{{ splitValue(row.value)[0] }}</span>
              <span v-if="i === 0" class="num text-sm font-semibold text-ink-3">/ {{ days }}</span>
              <span v-else-if="splitValue(row.value)[1]" class="text-xs font-semibold text-ink-3">{{ splitValue(row.value)[1] }}</span>
            </div>
          </div>
        </div>

        <!-- Weight -->
        <div>
          <h3 class="mb-2 text-sm font-semibold text-ink">{{ t("weight") }}</h3>
          <dl class="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
            <div v-for="row in weightRows" :key="row.label" class="min-w-0 border-l-2 border-line-strong pl-3">
              <dt class="text-xs font-semibold leading-tight text-ink-2">{{ row.label }}</dt>
              <dd class="num mt-0.5 font-display text-lg font-semibold leading-tight text-ink">
                {{ splitValue(row.value)[0] }}<span v-if="splitValue(row.value)[1]" class="ml-1 text-xs font-semibold text-ink-3">{{ splitValue(row.value)[1] }}</span>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  </SectionCard>
</template>
