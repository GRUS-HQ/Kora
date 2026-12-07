<script setup lang="ts">
import { ref } from "vue";
import { api, type WeightLog } from "../api";
import { t } from "../i18n";
import SectionCard from "./SectionCard.vue";
import AppIcon from "./AppIcon.vue";

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}

const today = isoDate(new Date());
const latest = ref<WeightLog | null>(null);
const loading = ref(true);
const form = ref({ weight_kg: null as number | null, measured_at: today, note: "" });
const saving = ref(false);
const status = ref<"idle" | "saved" | "error">("idle");

async function loadLatest() {
	loading.value = true;
	try {
		const res = await api.get<{ weight_logs: WeightLog[] }>(
			`/weight-logs?to=${isoDate(new Date())}`,
		);
		latest.value = res.weight_logs.at(-1) ?? null;
	} catch {
		status.value = "error";
	} finally {
		loading.value = false;
	}
}

async function save() {
	if (form.value.weight_kg === null) return;
	saving.value = true;
	status.value = "idle";
	try {
		await api.post("/weight-logs", {
			weight_kg: form.value.weight_kg,
			measured_at: form.value.measured_at,
			note: form.value.note || null,
		});
		form.value.weight_kg = null;
		form.value.note = "";
		status.value = "saved";
		await loadLatest();
	} catch {
		status.value = "error";
	} finally {
		saving.value = false;
	}
}

void loadLatest();
</script>

<template>
  <SectionCard :title="t('weight')">
    <div class="space-y-5">
      <!-- Latest measurement -->
      <div v-if="loading" class="h-[4.75rem] animate-pulse rounded-2xl bg-sunken" />
      <div v-else-if="latest" class="rounded-2xl bg-sunken px-4 py-3.5 ring-1 ring-line">
        <p class="text-sm font-semibold text-ink-2">{{ t("latestWeight") }}</p>
        <div class="mt-1 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <p class="flex items-baseline gap-1.5">
            <span class="num font-display text-5xl font-semibold leading-none tracking-tight text-ink">{{ latest.weight_kg }}</span>
            <span class="text-lg font-semibold text-ink-3">kg</span>
          </p>
          <div class="flex items-center gap-2 pb-0.5">
            <span v-if="latest.bmi !== null" class="num rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-ink ring-1 ring-line-strong">
              {{ t("bmi") }} {{ latest.bmi }}
            </span>
            <span class="num text-sm text-ink-2">{{ latest.measured_at.slice(0, 10) }}</span>
          </div>
        </div>
      </div>
      <div v-else class="rounded-2xl border border-dashed border-line-strong px-4 py-3.5">
        <p class="num font-display text-5xl font-semibold leading-none text-line-strong" aria-hidden="true">·</p>
      </div>

      <!-- New measurement -->
      <div class="grid grid-cols-2 gap-3">
        <label class="block">
          <span class="field-label mb-1.5">{{ t("weightKg") }}</span>
          <input v-model.number="form.weight_kg" type="number" step="0.1" min="1" inputmode="decimal" class="w-full" />
        </label>
        <label class="block">
          <span class="field-label mb-1.5">{{ t("logDate") }}</span>
          <input v-model="form.measured_at" type="date" :max="today" class="w-full" />
        </label>
        <label class="col-span-2 block">
          <span class="field-label mb-1.5">{{ t("notes") }}</span>
          <input v-model="form.note" type="text" class="w-full" />
        </label>
      </div>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button :disabled="saving || form.weight_kg === null" class="btn btn-primary w-full sm:w-auto" @click="save">
          {{ t("addWeight") }}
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
