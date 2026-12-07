<script setup lang="ts">
import { useRoute } from "vue-router";
import { t, type I18nKey } from "../i18n";
import AppIcon from "./AppIcon.vue";
import KoraMark from "./KoraMark.vue";

const route = useRoute();

const navItems: { name: string; labelKey: I18nKey; icon: string }[] = [
	{ name: "today", labelKey: "today", icon: "wake" },
	{ name: "history", labelKey: "history", icon: "calendar" },
	{ name: "stats", labelKey: "stats", icon: "chart" },
	{ name: "data", labelKey: "data", icon: "download" },
	{ name: "settings", labelKey: "settings", icon: "settings" },
];

function isActive(name: string): boolean {
	return route.name === name;
}
</script>

<template>
  <header class="sticky top-0 z-10 border-b border-line bg-canvas/85 backdrop-blur-md">
    <div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
      <div class="flex items-center gap-2.5">
        <KoraMark :size="34" />
        <span class="font-display text-xl font-bold tracking-tight text-ink">{{ t("appName") }}</span>
      </div>
      <nav class="hidden items-center gap-1 md:flex" :aria-label="t('appName')">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors"
          :class="isActive(item.name) ? 'bg-brand-soft text-brand-strong' : 'text-ink-2 hover:bg-sunken hover:text-ink'"
          :aria-current="isActive(item.name) ? 'page' : undefined"
        >
          <AppIcon :name="item.icon" :size="16" />
          {{ t(item.labelKey) }}
        </RouterLink>
      </nav>
    </div>
  </header>

  <!-- Mobile bottom navigation -->
  <nav
    class="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-canvas/90 backdrop-blur-md md:hidden"
    :aria-label="t('appName')"
    style="padding-bottom: env(safe-area-inset-bottom)"
  >
    <div class="mx-auto grid max-w-lg grid-cols-5">
      <RouterLink
        v-for="item in navItems"
        :key="item.name"
        :to="{ name: item.name }"
        class="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition-colors"
        :class="isActive(item.name) ? 'text-brand-strong' : 'text-ink-3'"
        :aria-current="isActive(item.name) ? 'page' : undefined"
      >
        <AppIcon :name="item.icon" :size="20" />
        {{ t(item.labelKey) }}
      </RouterLink>
    </div>
  </nav>
</template>
