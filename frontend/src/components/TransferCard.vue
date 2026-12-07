<script setup lang="ts">
import { ref } from "vue";
import { downloadFile, uploadCsv, type ImportResult } from "../api";
import { t, type I18nKey } from "../i18n";
import SectionCard from "./SectionCard.vue";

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
    <div class="space-y-5">
      <div>
        <h3 class="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400 mb-2">
          {{ t("exportData") }}
        </h3>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="b in exportButtons"
            :key="b.path"
            class="text-xs px-3 py-1.5 rounded-full border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition"
            @click="downloadFile(b.path, b.name)"
          >
            {{ b.labelKey ? t(b.labelKey) : b.label }}
          </button>
        </div>
      </div>

      <div class="border-t border-neutral-100 dark:border-neutral-700 pt-4">
        <h3 class="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400 mb-2">
          {{ t("importCsv") }}
        </h3>
        <div class="flex flex-wrap items-center gap-2">
          <select v-model="importModule" class="!py-1.5 text-sm">
            <option value="daily_logs">daily_logs</option>
            <option value="weight_logs">weight_logs</option>
          </select>
          <input type="file" accept=".csv,text/csv" class="text-sm file:mr-2 file:rounded-full file:border-0 file:bg-neutral-100 dark:file:bg-neutral-700 file:px-3 file:py-1 file:text-xs" @change="onFile" />
          <span v-if="file" class="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-40">
            {{ file.name }}
          </span>
          <button
            :disabled="importing || !file"
            class="text-xs px-3 py-1.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50 transition"
            @click="runImport"
          >
            {{ importing ? t("importing") : importModule === "daily_logs" ? t("importDaily") : t("importWeight") }}
          </button>
          <button
            class="text-xs px-3 py-1.5 rounded-full border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition"
            @click="downloadFile(`/import/template?module=${importModule}`, `kora-${importModule}-template.csv`)"
          >
            {{ t("downloadTemplate") }}
          </button>
        </div>

        <p v-if="error" class="mt-3 text-sm text-red-600">{{ error }}</p>
        <div v-if="result" class="mt-3 text-sm space-y-1">
          <p class="text-neutral-700 dark:text-neutral-300">
            {{ t("importResult") }}: {{ result.imported }} {{ t("imported") }},
            {{ result.skipped }} {{ t("skipped") }},
            {{ result.errors.length }} {{ t("errors") }}
          </p>
          <ul v-if="result.errors.length" class="text-red-600 max-h-32 overflow-auto text-xs space-y-0.5">
            <li v-for="(e, i) in result.errors" :key="i">#{{ e.row }}: {{ e.message }}</li>
          </ul>
        </div>
      </div>
    </div>
  </SectionCard>
</template>
