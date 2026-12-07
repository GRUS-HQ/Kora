<script setup lang="ts">
import { useRouter } from "vue-router";
import { clearToken } from "../api";
import { t, locale, setLocale, type Locale } from "../i18n";
import AppHeader from "../components/AppHeader.vue";
import SectionCard from "../components/SectionCard.vue";
import AppIcon from "../components/AppIcon.vue";

const router = useRouter();
const email = localStorage.getItem("kora_email") ?? "";

function logout() {
	clearToken();
	localStorage.removeItem("kora_email");
	router.push({ name: "login" });
}
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <AppHeader />
    <main class="mx-auto max-w-5xl space-y-4 px-4 pb-28 pt-5 sm:space-y-6 sm:px-6 sm:pb-10 sm:pt-8 md:pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <SectionCard :title="t('account')">
        <div class="space-y-4">
          <div class="flex items-center justify-between gap-3 rounded-2xl bg-sunken px-4 py-3.5 ring-1 ring-line">
            <div class="min-w-0">
              <p class="text-xs font-semibold uppercase tracking-wide text-ink-3">{{ t("email") }}</p>
              <p class="truncate font-semibold text-ink">{{ email || "·" }}</p>
            </div>
            <button class="btn btn-secondary btn-sm" @click="logout">
              <AppIcon name="logout" :size="15" />
              {{ t("logout") }}
            </button>
          </div>
        </div>
      </SectionCard>

      <SectionCard :title="t('preferences')">
        <label class="block max-w-xs">
          <span class="field-label mb-1.5">{{ t("language") }}</span>
          <select :value="locale" class="w-full" @change="setLocale(($event.target as HTMLSelectElement).value as Locale)">
            <option value="pt-PT">Português (PT)</option>
            <option value="en">English</option>
          </select>
        </label>
      </SectionCard>
    </main>
  </div>
</template>
