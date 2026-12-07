<script setup lang="ts">
import { useRouter } from "vue-router";
import { clearToken } from "../api";
import { t, locale, setLocale, type Locale } from "../i18n";
import AppIcon from "./AppIcon.vue";
import KoraMark from "./KoraMark.vue";

const router = useRouter();

function logout() {
	clearToken();
	router.push({ name: "login" });
}
</script>

<template>
  <header class="sticky top-0 z-10 border-b border-line bg-canvas/85 backdrop-blur-md">
    <div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
      <div class="flex items-center gap-2.5">
        <KoraMark :size="34" />
        <span class="font-display text-xl font-bold tracking-tight text-ink">{{ t("appName") }}</span>
      </div>
      <div class="flex items-center gap-1.5">
        <label class="sr-only" for="locale-select">{{ t("language") }}</label>
        <select id="locale-select" :value="locale" class="!border-transparent !bg-transparent !py-1.5 text-sm font-semibold" @change="setLocale(($event.target as HTMLSelectElement).value as Locale)">
          <option value="pt-PT">PT</option>
          <option value="en">EN</option>
        </select>
        <button class="btn btn-ghost btn-sm" @click="logout">
          <AppIcon name="logout" :size="16" />
          {{ t("logout") }}
        </button>
      </div>
    </div>
  </header>
</template>
