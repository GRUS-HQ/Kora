<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import {
	api,
	clearToken,
	downloadFile,
	uploadCsv,
	type DailyLog,
	type ImportResult,
	type StatsSummary,
	type WeightLog,
} from "../api";
import { t, locale, setLocale, type Locale } from "../i18n";

const router = useRouter();

function today(): string {
	return new Date().toISOString().slice(0, 10);
}

function daysAgo(n: number): string {
	return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
}

// --- Daily log form ---------------------------------------------------------

const logDate = ref(today());
const form = ref({
	wake_time: "",
	sleep_hours: null as number | null,
	water_ml: null as number | null,
	steps: null as number | null,
	exercise_min: null as number | null,
	study_min: null as number | null,
	screen_hours: null as number | null,
	junk_intake: false,
	notes: "",
});
const saving = ref(false);
const savedMsg = ref(false);
const todayLog = ref<DailyLog | null>(null);

async function loadTodayLog() {
	const res = await api.get<{ daily_logs: DailyLog[] }>(
		`/daily-logs?from=${today()}&to=${today()}`,
	);
	todayLog.value = res.daily_logs[0] ?? null;
	if (todayLog.value) {
		const l = todayLog.value;
		form.value = {
			wake_time: l.wake_time ?? "",
			sleep_hours: l.sleep_hours,
			water_ml: l.water_ml,
			steps: l.steps,
			exercise_min: l.exercise_min,
			study_min: l.study_min,
			screen_hours: l.screen_hours,
			junk_intake: l.junk_intake === 1,
			notes: l.notes ?? "",
		};
	}
}

async function saveLog() {
	saving.value = true;
	savedMsg.value = false;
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
		savedMsg.value = true;
		if (logDate.value === today()) await loadTodayLog();
	} finally {
		saving.value = false;
	}
}

// --- Weight -----------------------------------------------------------------

const weightForm = ref({ weight_kg: null as number | null, measured_at: today(), note: "" });
const weightSaving = ref(false);
const latestWeight = ref<WeightLog | null>(null);

async function loadLatestWeight() {
	const res = await api.get<{ weight_logs: WeightLog[] }>(
		`/weight-logs?to=${today()}`,
	);
	latestWeight.value = res.weight_logs.at(-1) ?? null;
}

async function saveWeight() {
	if (weightForm.value.weight_kg === null) return;
	weightSaving.value = true;
	try {
		await api.post("/weight-logs", {
			weight_kg: weightForm.value.weight_kg,
			measured_at: weightForm.value.measured_at,
			note: weightForm.value.note || null,
		});
		weightForm.value.weight_kg = null;
		weightForm.value.note = "";
		await loadLatestWeight();
	} finally {
		weightSaving.value = false;
	}
}

// --- Stats ------------------------------------------------------------------

const statsDays = ref<7 | 30>(7);
const stats = ref<StatsSummary | null>(null);
const statsLoading = ref(false);

async function loadStats() {
	statsLoading.value = true;
	try {
		stats.value = await api.get<StatsSummary>(
			`/stats/summary?from=${daysAgo(statsDays.value - 1)}&to=${today()}`,
		);
	} finally {
		statsLoading.value = false;
	}
}

const statRows = computed(() => {
	const s = stats.value;
	if (!s) return [];
	const fmt = (v: number | null) => (v === null ? "—" : v);
	return [
		{ label: t("daysLogged"), value: s.daily_logs.days_logged },
		{ label: t("avgSleep"), value: fmt(s.daily_logs.avg_sleep_hours) },
		{ label: t("totalWater"), value: fmt(s.daily_logs.total_water_ml) },
		{ label: t("totalSteps"), value: fmt(s.daily_logs.total_steps) },
		{ label: t("totalExercise"), value: fmt(s.daily_logs.total_exercise_min) },
		{ label: t("totalStudy"), value: fmt(s.daily_logs.total_study_min) },
		{ label: t("totalScreen"), value: fmt(s.daily_logs.total_screen_hours) },
		{ label: t("junkDays"), value: s.daily_logs.junk_days },
		{ label: t("latestWeight"), value: fmt(s.weight.latest_kg) },
		{ label: t("weightChange"), value: fmt(s.weight.change_kg) },
	];
});

// --- Transfer ---------------------------------------------------------------

const importModule = ref<"daily_logs" | "weight_logs">("daily_logs");
const importFile = ref<File | null>(null);
const importResult = ref<ImportResult | null>(null);
const importError = ref("");
const importing = ref(false);

function onFileChange(e: Event) {
	importFile.value = (e.target as HTMLInputElement).files?.[0] ?? null;
}

async function runImport() {
	if (!importFile.value) return;
	importing.value = true;
	importError.value = "";
	importResult.value = null;
	try {
		importResult.value = await uploadCsv<ImportResult>(importModule.value, importFile.value);
		await loadTodayLog();
		await loadLatestWeight();
	} catch (e) {
		importError.value = e instanceof Error ? e.message : String(e);
	} finally {
		importing.value = false;
	}
}

function logout() {
	clearToken();
	router.push({ name: "login" });
}

onMounted(() => {
	loadTodayLog();
	loadLatestWeight();
});
</script>

<template>
  <div class="min-h-screen bg-neutral-100 dark:bg-neutral-900">
    <header class="bg-white dark:bg-neutral-800 border-b">
      <div class="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
        <h1 class="text-xl font-bold">{{ t("appName") }}</h1>
        <div class="flex items-center gap-2">
          <select
            :value="locale"
            class="text-sm border rounded px-1 py-0.5 bg-transparent"
            @change="setLocale(($event.target as HTMLSelectElement).value as Locale)"
          >
            <option value="pt-PT">PT</option>
            <option value="en">EN</option>
          </select>
          <button class="text-sm border rounded px-3 py-1" @click="logout">
            {{ t("logout") }}
          </button>
        </div>
      </div>
    </header>

    <main class="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <!-- Daily log -->
      <section class="bg-white dark:bg-neutral-800 rounded-xl shadow p-4 space-y-3">
        <h2 class="font-semibold">{{ t("today") }} — {{ logDate }}</h2>
        <p v-if="logDate === today() && !todayLog" class="text-sm text-neutral-500">
          {{ t("noLogToday") }}
        </p>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <label class="text-sm">
            {{ t("logDate") }}
            <input v-model="logDate" type="date" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("wakeTime") }}
            <input v-model="form.wake_time" type="time" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("sleepHours") }}
            <input v-model.number="form.sleep_hours" type="number" step="0.5" min="0" max="24" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("waterMl") }}
            <input v-model.number="form.water_ml" type="number" min="0" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("steps") }}
            <input v-model.number="form.steps" type="number" min="0" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("exerciseMin") }}
            <input v-model.number="form.exercise_min" type="number" min="0" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("studyMin") }}
            <input v-model.number="form.study_min" type="number" min="0" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("screenHours") }}
            <input v-model.number="form.screen_hours" type="number" step="0.25" min="0" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm flex items-end gap-2 pb-1">
            <input v-model="form.junk_intake" type="checkbox" />
            {{ t("junkIntake") }}
          </label>
        </div>
        <label class="block text-sm">
          {{ t("notes") }}
          <textarea v-model="form.notes" rows="2" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
        </label>
        <div class="flex items-center gap-3">
          <button
            :disabled="saving"
            class="px-4 py-2 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 disabled:opacity-50"
            @click="saveLog"
          >
            {{ saving ? t("saving") : t("save") }}
          </button>
          <span v-if="savedMsg" class="text-sm text-green-600">{{ t("saved") }}</span>
        </div>
      </section>

      <!-- Weight -->
      <section class="bg-white dark:bg-neutral-800 rounded-xl shadow p-4 space-y-3">
        <h2 class="font-semibold">{{ t("latestWeight") }}</h2>
        <p v-if="latestWeight" class="text-lg">
          {{ latestWeight.weight_kg }} kg
          <span v-if="latestWeight.bmi !== null" class="text-sm text-neutral-500">
            · {{ t("bmi") }} {{ latestWeight.bmi }}
          </span>
          <span class="text-sm text-neutral-500">({{ latestWeight.measured_at.slice(0, 10) }})</span>
        </p>
        <p v-else class="text-sm text-neutral-500">—</p>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
          <label class="text-sm">
            {{ t("weightKg") }}
            <input v-model.number="weightForm.weight_kg" type="number" step="0.1" min="0" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("logDate") }}
            <input v-model="weightForm.measured_at" type="date" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
          <label class="text-sm">
            {{ t("notes") }}
            <input v-model="weightForm.note" type="text" class="mt-1 w-full border rounded px-2 py-1.5 bg-transparent" />
          </label>
        </div>
        <button
          :disabled="weightSaving || weightForm.weight_kg === null"
          class="px-4 py-2 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 disabled:opacity-50"
          @click="saveWeight"
        >
          {{ t("addWeight") }}
        </button>
      </section>

      <!-- Stats -->
      <section class="bg-white dark:bg-neutral-800 rounded-xl shadow p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="font-semibold">{{ t("stats") }}</h2>
          <div class="flex items-center gap-2">
            <button
              v-for="d in [7, 30] as const"
              :key="d"
              class="text-sm border rounded px-2 py-1"
              :class="statsDays === d ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : ''"
              @click="statsDays = d; loadStats()"
            >
              {{ d === 7 ? t("period7") : t("period30") }}
            </button>
          </div>
        </div>
        <div v-if="stats" class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
          <div v-for="row in statRows" :key="row.label" class="border rounded p-2">
            <div class="text-neutral-500">{{ row.label }}</div>
            <div class="font-semibold">{{ row.value }}</div>
          </div>
        </div>
        <p v-else class="text-sm text-neutral-500">—</p>
      </section>

      <!-- Transfer -->
      <section class="bg-white dark:bg-neutral-800 rounded-xl shadow p-4 space-y-3">
        <h2 class="font-semibold">{{ t("transfer") }}</h2>
        <div class="flex flex-wrap gap-2">
          <button class="text-sm border rounded px-3 py-1.5" @click="downloadFile('/export?format=json', 'kora-export.json')">
            {{ t("exportJson") }}
          </button>
          <button class="text-sm border rounded px-3 py-1.5" @click="downloadFile('/export?format=csv&module=daily_logs', 'kora-daily-logs.csv')">
            {{ t("exportCsv") }} (daily_logs)
          </button>
          <button class="text-sm border rounded px-3 py-1.5" @click="downloadFile('/export?format=csv&module=weight_logs', 'kora-weight-logs.csv')">
            {{ t("exportCsv") }} (weight_logs)
          </button>
          <button class="text-sm border rounded px-3 py-1.5" @click="downloadFile('/export?format=csv&module=all', 'kora-export.csv')">
            {{ t("exportAllCsv") }}
          </button>
        </div>

        <div class="border-t pt-3 space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <select v-model="importModule" class="text-sm border rounded px-2 py-1.5 bg-transparent">
              <option value="daily_logs">daily_logs</option>
              <option value="weight_logs">weight_logs</option>
            </select>
            <input type="file" accept=".csv,text/csv" class="text-sm" @change="onFileChange" />
            <button
              :disabled="importing || !importFile"
              class="text-sm px-3 py-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 disabled:opacity-50"
              @click="runImport"
            >
              {{ importing ? t("saving") : t("importDaily") }}
            </button>
            <button
              class="text-sm border rounded px-3 py-1.5"
              @click="downloadFile(`/import/template?module=${importModule}`, `kora-${importModule}-template.csv`)"
            >
              {{ t("downloadTemplate") }}
            </button>
          </div>
          <p v-if="importError" class="text-sm text-red-600">{{ importError }}</p>
          <div v-if="importResult" class="text-sm space-y-1">
            <p>
              {{ t("importResult") }}: {{ importResult.imported }} {{ t("imported") }},
              {{ importResult.skipped }} {{ t("skipped") }},
              {{ importResult.errors.length }} {{ t("errors") }}
            </p>
            <ul v-if="importResult.errors.length" class="text-red-600 max-h-32 overflow-auto">
              <li v-for="(e, i) in importResult.errors" :key="i">
                #{{ e.row }}: {{ e.message }}
              </li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
