<script setup lang="ts">
import { ref } from "vue";
import { api, type WeightLog } from "../api";
import { t } from "../i18n";
import SectionCard from "./SectionCard.vue";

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
    <div class="space-y-4">
      <div v-if="loading" class="text-sm text-neutral-400 animate-pulse">…</div>
      <div v-else-if="latest" class="flex items-baseline gap-3">
        <span class="text-3xl font-semibold tracking-tight">{{ latest.weight_kg }}</span>
        <span class="text-sm text-neutral-500">kg</span>
        <span v-if="latest.bmi !== null" class="text-sm text-neutral-500">
          · {{ t("bmi") }} {{ latest.bmi }}
        </span>
        <span class="ml-auto text-xs text-neutral-400">{{ latest.measured_at.slice(0, 10) }}</span>
      </div>
      <p v-else class="text-sm text-neutral-500">—</p>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("weightKg") }}
          <input v-model.number="form.weight_kg" type="number" step="0.1" min="1" inputmode="decimal" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {{ t("logDate") }}
          <input v-model="form.measured_at" type="date" :max="today" class="mt-1 w-full" />
        </label>
        <label class="text-xs font-medium text-neutral-500 dark:text-neutral-400 col-span-2 sm:col-span-1">
          {{ t("notes") }}
          <input v-model="form.note" type="text" class="mt-1 w-full" />
        </label>
      </div>

      <div class="flex items-center gap-3">
        <button
          :disabled="saving || form.weight_kg === null"
          class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium disabled:opacity-50 transition"
          @click="save"
        >
          {{ t("addWeight") }}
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
