<script setup lang="ts">
import { ref } from "vue";
import { downloadFile, uploadCsv, type ImportResult } from "../api";
import { t, type I18nKey } from "../i18n";
import SectionCard from "./SectionCard.vue";
import AppIcon from "./AppIcon.vue";

const importModule = ref<"daily_logs" | "weight_logs">("daily_logs");
const file = ref<File | null>(null);
const importing = ref(false);
const result = ref<ImportResult | null>(null);
const error = ref("");

function onFile(e: Event) {
	file.value = (e.target as HTMLInputElement).files?.[0] ?? null;
}

async function runImport() {
	if (!file.value) return;
	importing.value = true;
	error.value = "";
	result.value = null;
	try {
		result.value = await uploadCsv<ImportResult>(importModule.value, file.value);
		file.value = null;
	} catch (e) {
		error.value = e instanceof Error ? e.message : String(e);
	} finally {
		importing.value = false;
	}
}

const exportButtons: { labelKey?: I18nKey; label?: string; path: string; name: string }[] = [
	{ labelKey: "exportJson", path: "/export?format=json", name: "kora-export.json" },
	{ label: "CSV · daily_logs", path: "/export?format=csv&module=daily_logs", name: "kora-daily-logs.csv" },
	{ label: "CSV · weight_logs", path: "/export?format=csv&module=weight_logs", name: "kora-weight-logs.csv" },
	{ labelKey: "exportAllCsv", path: "/export?format=csv&module=all", name: "kora-export.csv" },
];
</script>

<template>
  <SectionCard :title="t('transfer')">
    <div class="grid gap-6 md:grid-cols-2 md:gap-0 md:divide-x md:divide-line">
      <!-- Export -->
      <div class="md:pr-8">
        <h3 class="mb-3 text-sm font-semibold text-ink">{{ t("exportData") }}</h3>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="b in exportButtons"
            :key="b.path"
            class="btn btn-secondary btn-sm"
            @click="downloadFile(b.path, b.name)"
          >
            <AppIcon name="download" :size="15" />
            {{ b.labelKey ? t(b.labelKey) : b.label }}
          </button>
        </div>
      </div>

      <!-- Import -->
      <div class="border-t border-line pt-6 md:border-t-0 md:pl-8 md:pt-0">
        <h3 class="mb-3 text-sm font-semibold text-ink">{{ t("importCsv") }}</h3>
        <div class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <select v-model="importModule" class="!py-1.5 text-sm">
              <option value="daily_logs">daily_logs</option>
              <option value="weight_logs">weight_logs</option>
            </select>
            <button
              class="btn btn-ghost btn-sm"
              @click="downloadFile(`/import/template?module=${importModule}`, `kora-${importModule}-template.csv`)"
            >
              <AppIcon name="file" :size="15" />
              {{ t("downloadTemplate") }}
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-sunken/60 p-3">
            <input
              type="file"
              accept=".csv,text/csv"
              class="min-w-48 flex-1 text-sm text-ink-2 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-ink hover:file:bg-sunken"
              @change="onFile"
            />
            <span v-if="file" class="max-w-40 truncate text-xs text-ink-2">
              {{ file.name }}
            </span>
            <button :disabled="importing || !file" class="btn btn-primary btn-sm" @click="runImport">
              <AppIcon name="upload" :size="15" />
              {{ importing ? t("importing") : importModule === "daily_logs" ? t("importDaily") : t("importWeight") }}
            </button>
          </div>

          <p v-if="error" role="alert" class="status status-error">
            <AppIcon name="alert" :size="16" />
            {{ error }}
          </p>
          <div v-if="result" role="status" class="space-y-1.5 rounded-2xl bg-brand-soft px-4 py-3 text-sm">
            <p class="font-semibold text-ink">
              {{ t("importResult") }}: {{ result.imported }} {{ t("imported") }},
              {{ result.skipped }} {{ t("skipped") }},
              {{ result.errors.length }} {{ t("errors") }}
            </p>
            <ul v-if="result.errors.length" class="max-h-32 space-y-0.5 overflow-auto text-xs font-medium text-danger">
              <li v-for="(e, i) in result.errors" :key="i">#{{ e.row }}: {{ e.message }}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </SectionCard>
</template>
