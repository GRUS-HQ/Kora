<script setup lang="ts">
import { computed, ref } from "vue";
import { api, type DailyLog, type WeightLog } from "../api";
import { t, locale } from "../i18n";
import { stripUnit } from "../metrics";
import AppHeader from "../components/AppHeader.vue";
import SectionCard from "../components/SectionCard.vue";
import AppIcon from "../components/AppIcon.vue";

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}

const HISTORY_DAYS = 90;
const fromDate = isoDate(new Date(Date.now() - (HISTORY_DAYS - 1) * 86_400_000));
const today = isoDate(new Date());

const dailyLogs = ref<DailyLog[]>([]);
const weightLogs = ref<WeightLog[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const actionError = ref(false);
const deleted = ref(false);
const confirming = ref<{ kind: "daily" | "weight"; id: string } | null>(null);

async function load() {
	loading.value = true;
	loadFailed.value = false;
	try {
		const [daily, weight] = await Promise.all([
			api.get<{ daily_logs: DailyLog[] }>(`/daily-logs?from=${fromDate}&to=${today}`),
			api.get<{ weight_logs: WeightLog[] }>(`/weight-logs?from=${fromDate}&to=${today}`),
		]);
		dailyLogs.value = daily.daily_logs;
		weightLogs.value = weight.weight_logs;
	} catch {
		loadFailed.value = true;
	} finally {
		loading.value = false;
	}
}

const dailyDesc = computed(() => [...dailyLogs.value].sort((a, b) => b.log_date.localeCompare(a.log_date)));
const weightDesc = computed(() =>
	[...weightLogs.value].sort((a, b) => b.measured_at.localeCompare(a.measured_at)),
);

function formatDay(iso: string): string {
	const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
	if (Number.isNaN(d.getTime())) return iso;
	const weekday = new Intl.DateTimeFormat(locale.value, { weekday: "short" }).format(d);
	const rest = new Intl.DateTimeFormat(locale.value, { day: "numeric", month: "short" }).format(d);
	return `${weekday} · ${rest}`;
}

interface Chip {
	label: string;
	value: string;
	accent?: string;
}

function dailyChips(log: DailyLog): Chip[] {
	const chips: Chip[] = [];
	const push = (label: string, value: string | number | null | undefined, unit = "") => {
		if (value !== null && value !== undefined && value !== "") {
			chips.push({ label, value: `${value}${unit}` });
		}
	};
	push(stripUnit(t("wakeTime")), log.wake_time);
	const sleepParts: string[] = [];
	if (log.sleep_hours !== null) sleepParts.push(`${log.sleep_hours} h`);
	if (log.sleep_minutes) sleepParts.push(`${log.sleep_minutes} min`);
	if (sleepParts.length) {
		chips.push({ label: stripUnit(t("sleepHours")), value: sleepParts.join(" ") });
	}
	push(stripUnit(t("waterMl")), log.water_ml, " ml");
	push(t("steps"), log.steps);
	push(stripUnit(t("exerciseMin")), log.exercise_min, " min");
	push(stripUnit(t("studyMin")), log.study_min, " min");
	push(stripUnit(t("screenHours")), log.screen_hours, " h");
	if (log.junk_intake === 1) chips.push({ label: t("junkShort"), value: "", accent: "var(--m-junk)" });
	return chips;
}

async function remove(kind: "daily" | "weight", id: string) {
	const key = { kind, id };
	if (confirming.value?.kind === kind && confirming.value.id === id) {
		confirming.value = null;
		actionError.value = false;
		deleted.value = false;
		try {
			await api.delete(kind === "daily" ? `/daily-logs/${id}` : `/weight-logs/${id}`);
			deleted.value = true;
			await load();
		} catch {
			actionError.value = true;
		}
	} else {
		confirming.value = key;
		deleted.value = false;
	}
}

void load();
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <AppHeader />
    <main class="mx-auto max-w-5xl space-y-4 px-4 pb-28 pt-5 sm:space-y-6 sm:px-6 sm:pb-10 sm:pt-8 md:pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <SectionCard :title="t('history')">
        <div class="space-y-6">
          <p v-if="loading" class="animate-pulse text-sm text-ink-3">…</p>
          <p v-else-if="loadFailed" role="alert" class="status status-error">
            <AppIcon name="alert" :size="16" />
            {{ t("loadError") }}
          </p>
          <template v-else>
            <!-- Daily logs -->
            <div>
              <h3 class="mb-2 text-sm font-semibold text-ink">{{ t("dailyLog") }}</h3>
              <p v-if="!dailyDesc.length" class="text-sm text-ink-3">{{ t("noRecords") }}</p>
              <ul v-else class="divide-y divide-line">
                <li v-for="log in dailyDesc" :key="log.id" class="flex items-start justify-between gap-3 py-3">
                  <div class="min-w-0">
                    <RouterLink
                      :to="{ name: 'today', query: { date: log.log_date } }"
                      class="font-semibold text-ink hover:text-brand-strong"
                    >
                      {{ formatDay(log.log_date) }}
                    </RouterLink>
                    <div v-if="dailyChips(log).length" class="mt-1.5 flex flex-wrap gap-1.5">
                      <span
                        v-for="chip in dailyChips(log)"
                        :key="chip.label"
                        class="inline-flex items-center gap-1 rounded-full bg-sunken px-2 py-0.5 text-xs font-medium text-ink-2 ring-1 ring-line"
                      >
                        <span
                          v-if="chip.accent"
                          class="size-1.5 rounded-full"
                          :style="{ background: chip.accent }"
                          aria-hidden="true"
                        />
                        <span v-if="chip.value">{{ chip.label }} {{ chip.value }}</span>
                        <span v-else>{{ chip.label }}</span>
                      </span>
                    </div>
                    <p v-if="log.notes" class="mt-1 truncate text-xs text-ink-3">{{ log.notes }}</p>
                  </div>
                  <div class="flex shrink-0 items-center gap-1">
                    <RouterLink
                      :to="{ name: 'today', query: { date: log.log_date } }"
                      class="btn btn-ghost btn-sm"
                      :aria-label="t('edit')"
                      :title="t('edit')"
                    >
                      <AppIcon name="pencil" :size="15" />
                    </RouterLink>
                    <button
                      class="btn btn-sm"
                      :class="confirming?.kind === 'daily' && confirming.id === log.id ? 'btn-secondary !text-danger' : 'btn-ghost'"
                      @click="remove('daily', log.id)"
                    >
                      <AppIcon :name="confirming?.kind === 'daily' && confirming.id === log.id ? 'alert' : 'trash'" :size="15" />
                      {{ confirming?.kind === 'daily' && confirming.id === log.id ? t("confirmDelete") : "" }}
                    </button>
                  </div>
                </li>
              </ul>
            </div>

            <!-- Weight logs -->
            <div class="border-t border-line pt-5">
              <h3 class="mb-2 text-sm font-semibold text-ink">{{ t("weight") }}</h3>
              <p v-if="!weightDesc.length" class="text-sm text-ink-3">{{ t("noRecords") }}</p>
              <ul v-else class="divide-y divide-line">
                <li v-for="log in weightDesc" :key="log.id" class="flex items-center justify-between gap-3 py-3">
                  <div class="min-w-0">
                    <p class="font-semibold text-ink">{{ formatDay(log.measured_at) }}</p>
                    <p class="mt-0.5 text-sm text-ink-2">
                      <span class="num font-semibold">{{ log.weight_kg }} kg</span>
                      <span v-if="log.bmi !== null" class="num ml-2 text-ink-3">{{ t("bmi") }} {{ log.bmi }}</span>
                    </p>
                    <p v-if="log.note" class="mt-0.5 truncate text-xs text-ink-3">{{ log.note }}</p>
                  </div>
                  <button
                    class="btn btn-sm shrink-0"
                    :class="confirming?.kind === 'weight' && confirming.id === log.id ? 'btn-secondary !text-danger' : 'btn-ghost'"
                    @click="remove('weight', log.id)"
                  >
                    <AppIcon :name="confirming?.kind === 'weight' && confirming.id === log.id ? 'alert' : 'trash'" :size="15" />
                    {{ confirming?.kind === 'weight' && confirming.id === log.id ? t("confirmDelete") : "" }}
                  </button>
                </li>
              </ul>
            </div>
          </template>

          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span v-if="deleted" role="status" class="status status-ok">
              <AppIcon name="check" :size="16" />
              {{ t("deleted") }}
            </span>
            <span v-if="actionError" role="alert" class="status status-error">
              <AppIcon name="alert" :size="16" />
              {{ t("actionError") }}
            </span>
          </div>
        </div>
      </SectionCard>
    </main>
  </div>
</template>
