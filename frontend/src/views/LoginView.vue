<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { api, setToken, ApiError } from "../api";
import { t, locale, setLocale, type Locale } from "../i18n";

const router = useRouter();
const mode = ref<"login" | "register">("login");

const email = ref("");
const password = ref("");
const heightCm = ref<number | null>(null);
const error = ref("");
const loading = ref(false);

async function submit() {
	error.value = "";
	loading.value = true;
	try {
		if (mode.value === "register") {
			await api.post("/auth/register", {
				email: email.value,
				password: password.value,
				height_cm: heightCm.value ?? undefined,
			});
		}
		const res = await api.post<{ token: string }>("/auth/login", {
			email: email.value,
			password: password.value,
		});
		setToken(res.token);
		await router.push({ name: "today" });
	} catch (e) {
		error.value =
			e instanceof ApiError && e.status !== 401
				? e.message
				: mode.value === "login"
					? t("loginError")
					: t("registerError");
	} finally {
		loading.value = false;
	}
}
</script>

<template>
  <div class="min-h-dvh bg-gradient-to-b from-teal-50 via-neutral-100 to-neutral-100 dark:from-neutral-950 dark:via-neutral-900 dark:to-neutral-900 flex flex-col items-center justify-center px-4 py-10">
    <div class="w-full max-w-sm">
      <div class="flex items-center justify-between mb-6">
        <div class="flex items-center gap-2.5">
          <span class="w-9 h-9 rounded-xl bg-teal-600 text-white grid place-items-center font-bold">
            K
          </span>
          <div>
            <div class="font-semibold text-lg leading-tight">{{ t("appName") }}</div>
            <div class="text-xs text-neutral-500">{{ t("tagline") }}</div>
          </div>
        </div>
        <select
          :value="locale"
          :aria-label="t('language')"
          class="!py-1.5 text-sm"
          @change="setLocale(($event.target as HTMLSelectElement).value as Locale)"
        >
          <option value="pt-PT">PT</option>
          <option value="en">EN</option>
        </select>
      </div>

      <form
        class="bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-sm p-6 space-y-4"
        @submit.prevent="submit"
      >
        <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-700/60">
          <button
            type="button"
            class="py-2 rounded-lg text-sm font-medium transition"
            :class="mode === 'login' ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'"
            @click="mode = 'login'"
          >
            {{ t("login") }}
          </button>
          <button
            type="button"
            class="py-2 rounded-lg text-sm font-medium transition"
            :class="mode === 'register' ? 'bg-white dark:bg-neutral-800 shadow-sm' : 'text-neutral-500'"
            @click="mode = 'register'"
          >
            {{ t("register") }}
          </button>
        </div>

        <label class="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
          {{ t("email") }}
          <input
            v-model="email"
            name="email"
            type="email"
            required
            autocomplete="email"
            inputmode="email"
            autocapitalize="none"
            spellcheck="false"
            placeholder="voce@exemplo.com"
            class="mt-1.5 w-full"
          />
        </label>

        <label class="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
          {{ t("password") }}
          <input
            v-model="password"
            name="password"
            type="password"
            required
            minlength="8"
            :autocomplete="mode === 'register' ? 'new-password' : 'current-password'"
            class="mt-1.5 w-full"
          />
        </label>

        <label v-if="mode === 'register'" class="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
          {{ t("heightCm") }} <span class="text-neutral-400 font-normal">({{ t("optional") }})</span>
          <input
            v-model.number="heightCm"
            name="height_cm"
            type="number"
            min="50"
            max="250"
            step="0.1"
            inputmode="decimal"
            class="mt-1.5 w-full"
          />
        </label>

        <p
          v-if="error"
          role="alert"
          class="text-sm text-red-600 bg-red-50 dark:bg-red-950/40 rounded-lg px-3 py-2"
        >
          {{ error }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium disabled:opacity-50 transition"
        >
          {{ loading ? "…" : mode === "login" ? t("login") : t("register") }}
        </button>
      </form>

      <p class="mt-6 text-center text-xs text-neutral-400">
        {{ t("tagline") }}
      </p>
    </div>
  </div>
</template>
