<script setup lang="ts">
import { ref, watch } from "vue";
import { api, ApiError, type DailyLog } from "../api";
import { t } from "../i18n";
import SectionCard from "./SectionCard.vue";

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}

const today = isoDate(new Date());
const logDate = ref(today);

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
</script>

<template>
  <SectionCard :title="t('dailyLog')" :subtitle="t('backfillHint')">
    <div class="space-y-4">
      <div class="flex flex-wrap items-center gap-3">
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("logDate") }}
          <input v-model="logDate" type="date" :max="today" class="mt-1 block" />
        </label>
        <span
          v-if="logDate === today"
          class="text-xs px-2 py-1 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300"
        >
          {{ t("today") }}
        </span>
        <span
          v-else-if="existing"
          class="text-xs px-2 py-1 rounded-full bg-neutral-100 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300"
        >
          {{ existing.log_date }}
        </span>
      </div>

      <p v-if="loading" class="text-sm text-neutral-400 animate-pulse">…</p>
      <p v-else-if="logDate === today && !existing" class="text-sm text-neutral-500">
        {{ t("noLogToday") }}
      </p>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("wakeTime") }}
          <input v-model="form.wake_time" type="time" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("sleepHours") }}
          <input v-model.number="form.sleep_hours" type="number" step="0.5" min="0" max="24" inputmode="decimal" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("sleepMinutes") }}
          <input v-model.number="form.sleep_minutes" type="number" step="1" min="0" max="59" inputmode="numeric" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("waterMl") }}
          <input v-model.number="form.water_ml" type="number" min="0" inputmode="numeric" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("steps") }}
          <input v-model.number="form.steps" type="number" min="0" inputmode="numeric" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("exerciseMin") }}
          <input v-model.number="form.exercise_min" type="number" min="0" inputmode="numeric" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("studyMin") }}
          <input v-model.number="form.study_min" type="number" min="0" inputmode="numeric" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("screenHours") }}
          <input v-model.number="form.screen_hours" type="number" step="0.25" min="0" inputmode="decimal" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400 flex items-center gap-2 self-end pb-2">
          <input v-model="form.junk_intake" type="checkbox" />
          {{ t("junkIntake") }}
        </label>
      </div>

      <label class="block text-xs font-medium text-neutral-500 dark:text-neutral-400">
        {{ t("notes") }}
        <textarea v-model="form.notes" rows="2" class="mt-1 w-full" />
      </label>

      <div class="flex items-center gap-3">
        <button
          :disabled="saving || loading"
          class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium disabled:opacity-50 transition"
          @click="save"
        >
          {{ saving ? t("saving") : t("save") }}
        </button>
        <span v-if="status === 'saved'" class="text-sm text-teal-600 dark:text-teal-400">
          {{ t("saved") }}
        </span>
        <span v-if="status === 'error'" class="text-sm text-red-600">
          {{ t("saveError") }}
        </span>
      </div>
    </div>
  </SectionCard>
</template>
