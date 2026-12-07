<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { api, ApiError, type DailyLog } from "../api";
import { t, locale } from "../i18n";
import SectionCard from "./SectionCard.vue";
import MetricTile from "./MetricTile.vue";
import DayRing from "./DayRing.vue";
import AppIcon from "./AppIcon.vue";
import { METRICS, stripUnit } from "../metrics";

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}

const today = isoDate(new Date());
const route = useRoute();
const initialDate =
	typeof route.query.date === "string" &&
	/^\d{4}-\d{2}-\d{2}$/.test(route.query.date) &&
	route.query.date <= today
		? route.query.date
		: today;
const logDate = ref(initialDate);

const emptyForm = () => ({
	wake_time: "",
	sleep_hours: null as number | null,
	sleep_minutes: null as number | null,
	water_ml: null as number | null,
	steps: null as number | null,
	exercise_min: null as number | null,
	study_min: null as number | null,
	screen_hours: null as number | null,
	junk_intake: false,
	notes: "",
});

const form = ref(emptyForm());
const existing = ref<DailyLog | null>(null);
const loading = ref(false);
const saving = ref(false);
const status = ref<"idle" | "saved" | "error">("idle");

function fillFrom(log: DailyLog | null) {
	existing.value = log;
	form.value = log
		? {
				wake_time: log.wake_time ?? "",
				sleep_hours: log.sleep_hours,
				sleep_minutes: log.sleep_minutes,
				water_ml: log.water_ml,
				steps: log.steps,
				exercise_min: log.exercise_min,
				study_min: log.study_min,
				screen_hours: log.screen_hours,
				junk_intake: log.junk_intake === 1,
				notes: log.notes ?? "",
			}
		: emptyForm();
}

async function loadDate(date: string) {
	loading.value = true;
	try {
		const res = await api.get<{ daily_logs: DailyLog[] }>(
			`/daily-logs?from=${date}&to=${date}`,
		);
		fillFrom(res.daily_logs[0] ?? null);
	} catch {
		status.value = "error";
	} finally {
		loading.value = false;
	}
}

watch(logDate, (d) => {
	status.value = "idle";
	void loadDate(d);
});

async function save() {
	saving.value = true;
	status.value = "idle";
	try {
		const body: Record<string, unknown> = { log_date: logDate.value };
		for (const [key, value] of Object.entries(form.value)) {
			if (key === "junk_intake") {
				body[key] = value ? 1 : 0;
			} else if (value !== "" && value !== null) {
				body[key] = value;
			}
		}
		await api.post("/daily-logs", body);
		status.value = "saved";
		await loadDate(logDate.value);
	} catch (e) {
		status.value = "error";
		if (!(e instanceof ApiError)) console.error(e);
	} finally {
		saving.value = false;
	}
}

void loadDate(logDate.value);

// ---- Presentation only (derived from existing state; no business logic) ----

function isFilled(v: unknown): boolean {
	return v !== "" && v !== null && v !== undefined;
}

const filledByField = computed<Record<string, boolean>>(() => ({
	wake_time: isFilled(form.value.wake_time),
	sleep_hours: isFilled(form.value.sleep_hours) || isFilled(form.value.sleep_minutes),
	water_ml: isFilled(form.value.water_ml),
	steps: isFilled(form.value.steps),
	exercise_min: isFilled(form.value.exercise_min),
	study_min: isFilled(form.value.study_min),
	screen_hours: isFilled(form.value.screen_hours),
}));

const ringSegments = computed(() =>
	METRICS.map((m) => ({ key: m.field, color: m.color, filled: filledByField.value[m.field] ?? false })),
);
const filledCount = computed(() => ringSegments.value.filter((s) => s.filled).length);

const dateParts = computed(() => {
	const d = new Date(`${logDate.value}T12:00:00`);
	if (Number.isNaN(d.getTime())) return null;
	const weekday = new Intl.DateTimeFormat(locale.value, { weekday: "long" }).format(d);
	return {
		weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
		rest: new Intl.DateTimeFormat(locale.value, { day: "numeric", month: "long", year: "numeric" }).format(d),
	};
});
</script>

<template>
  <SectionCard :title="t('dailyLog')" :subtitle="t('backfillHint')">
    <div class="space-y-6">
      <!-- Day header: what day am I filling in, and how complete is it? -->
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0 space-y-3">
          <div class="flex min-h-7 flex-wrap items-center gap-2">
            <span
              v-if="logDate === today"
              class="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand-strong"
            >
              {{ t("today") }}
            </span>
            <span
              v-else-if="existing"
              class="inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-semibold text-ink-2 ring-1 ring-line"
            >
              <AppIcon name="check" :size="12" />
              {{ existing.log_date }}
            </span>
            <span v-if="loading" class="animate-pulse text-sm text-ink-3">…</span>
          </div>
          <div v-if="dateParts">
            <p class="font-display text-[1.75rem] font-semibold leading-none tracking-tight text-ink min-[400px]:text-4xl sm:text-5xl">
              {{ dateParts.weekday }}
            </p>
            <p class="mt-2 text-base text-ink-2">{{ dateParts.rest }}</p>
          </div>
          <label class="inline-flex items-center gap-2 text-sm font-semibold text-ink-2">
            <AppIcon name="calendar" :size="16" />
            {{ t("logDate") }}
            <input v-model="logDate" type="date" :max="today" class="!py-1.5 !text-sm" />
          </label>
        </div>

        <DayRing :segments="ringSegments" :size="88" class="min-[400px]:size-[104px]! sm:size-[120px]!">
          <div class="text-center leading-none">
            <span class="num font-display text-3xl font-semibold text-ink">{{ filledCount }}</span>
            <span class="num text-sm font-semibold text-ink-3">/{{ METRICS.length }}</span>
          </div>
        </DayRing>
      </div>

      <!-- Empty state -->
      <p v-if="!loading && logDate === today && !existing" class="-mt-1 rounded-xl bg-sunken px-4 py-3 text-sm text-ink-2 ring-1 ring-line">
        {{ t("noLogToday") }}
      </p>

      <div class="space-y-3" :aria-busy="loading" :class="loading ? 'opacity-60' : ''" style="transition: opacity 0.2s">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricTile :label="stripUnit(t('wakeTime'))" icon="wake" accent="var(--m-wake)" :filled="filledByField.wake_time">
            <input v-model="form.wake_time" type="time" step="60" class="tile-input" />
          </MetricTile>
          <MetricTile :label="stripUnit(t('sleepHours'))" icon="sleep" accent="var(--m-sleep)" :filled="filledByField.sleep_hours">
            <span class="flex items-baseline gap-1.5">
              <input v-model.number="form.sleep_hours" type="number" step="1" min="0" max="23" inputmode="numeric" placeholder="0" class="tile-input tile-input--short" />
              <span class="tile-unit">h</span>
              <input v-model.number="form.sleep_minutes" type="number" step="1" min="0" max="59" inputmode="numeric" placeholder="0" class="tile-input tile-input--short" />
              <span class="tile-unit">min</span>
            </span>
          </MetricTile>
          <MetricTile :label="stripUnit(t('waterMl'))" icon="water" accent="var(--m-water)" unit="ml" :filled="filledByField.water_ml">
            <input v-model.number="form.water_ml" type="number" min="0" inputmode="numeric" placeholder="0" class="tile-input" />
          </MetricTile>
          <MetricTile :label="stripUnit(t('steps'))" icon="steps" accent="var(--m-steps)" :filled="filledByField.steps">
            <input v-model.number="form.steps" type="number" min="0" inputmode="numeric" placeholder="0" class="tile-input" />
          </MetricTile>
          <MetricTile :label="stripUnit(t('exerciseMin'))" icon="exercise" accent="var(--m-exercise)" unit="min" :filled="filledByField.exercise_min">
            <input v-model.number="form.exercise_min" type="number" min="0" inputmode="numeric" placeholder="0" class="tile-input" />
          </MetricTile>
          <MetricTile :label="stripUnit(t('studyMin'))" icon="study" accent="var(--m-study)" unit="min" :filled="filledByField.study_min">
            <input v-model.number="form.study_min" type="number" min="0" inputmode="numeric" placeholder="0" class="tile-input" />
          </MetricTile>
          <MetricTile :label="stripUnit(t('screenHours'))" icon="screen" accent="var(--m-screen)" unit="h" :filled="filledByField.screen_hours">
            <input v-model.number="form.screen_hours" type="number" step="0.25" min="0" inputmode="decimal" placeholder="0" class="tile-input" />
          </MetricTile>
          <MetricTile
            :label="t('junkIntake')"
            icon="junk"
            accent="var(--m-junk)"
            :filled="form.junk_intake"
            class="cursor-pointer"
          >
            <input v-model="form.junk_intake" type="checkbox" class="switch" />
          </MetricTile>
        </div>

        <label class="block">
          <span class="field-label mb-1.5">{{ t("notes") }}</span>
          <textarea v-model="form.notes" rows="2" class="w-full" />
        </label>
      </div>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button :disabled="saving || loading" class="btn btn-primary w-full sm:w-auto sm:min-w-40" @click="save">
          {{ saving ? t("saving") : t("save") }}
        </button>
        <span v-if="status === 'saved'" role="status" class="status status-ok">
          <AppIcon name="check" :size="16" />
          {{ t("saved") }}
        </span>
        <span v-if="status === 'error'" role="alert" class="status status-error">
          <AppIcon name="alert" :size="16" />
          {{ t("saveError") }}
        </span>
      </div>
    </div>
  </SectionCard>
</template>
