<script setup lang="ts">
import { useRouter } from "vue-router";
import { clearToken } from "../api";
import { t, locale, setLocale, type Locale } from "../i18n";

const router = useRouter();

function logout() {
	clearToken();
	router.push({ name: "login" });
}
</script>

<template>
  <header class="sticky top-0 z-10 bg-white/80 dark:bg-neutral-900/80 backdrop-blur border-b border-neutral-200 dark:border-neutral-700">
    <div class="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="w-8 h-8 rounded-xl bg-teal-600 text-white grid place-items-center font-bold text-sm">
          K
        </span>
        <span class="font-semibold tracking-tight">{{ t("appName") }}</span>
      </div>
      <div class="flex items-center gap-2">
        <label class="sr-only" for="locale-select">{{ t("language") }}</label>
        <select
          id="locale-select"
          :value="locale"
          class="!py-1.5 text-sm"
          @change="setLocale(($event.target as HTMLSelectElement).value as Locale)"
        >
          <option value="pt-PT">PT</option>
          <option value="en">EN</option>
        </select>
        <button
          class="text-sm px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
          @click="logout"
        >
          {{ t("logout") }}
        </button>
      </div>
    </div>
  </header>
</template>
