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
		if (mode.value === "login") {
			const res = await api.post<{ token: string }>("/auth/login", {
				email: email.value,
				password: password.value,
			});
			setToken(res.token);
		} else {
			await api.post("/auth/register", {
				email: email.value,
				password: password.value,
				height_cm: heightCm.value ?? undefined,
			});
			const res = await api.post<{ token: string }>("/auth/login", {
				email: email.value,
				password: password.value,
			});
			setToken(res.token);
		}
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
  <div class="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-900 p-4">
    <form
      class="w-full max-w-sm bg-white dark:bg-neutral-800 rounded-xl shadow p-6 space-y-4"
      @submit.prevent="submit"
    >
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold">{{ t("appName") }}</h1>
          <p class="text-sm text-neutral-500">{{ t("tagline") }}</p>
        </div>
        <select
          :value="locale"
          class="text-sm border rounded px-1 py-0.5 bg-transparent"
          @change="setLocale(($event.target as HTMLSelectElement).value as Locale)"
        >
          <option value="pt-PT">PT</option>
          <option value="en">EN</option>
        </select>
      </div>

      <div class="flex rounded-lg overflow-hidden border text-sm">
        <button
          type="button"
          class="flex-1 py-1.5"
          :class="mode === 'login' ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : ''"
          @click="mode = 'login'"
        >
          {{ t("login") }}
        </button>
        <button
          type="button"
          class="flex-1 py-1.5"
          :class="mode === 'register' ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : ''"
          @click="mode = 'register'"
        >
          {{ t("register") }}
        </button>
      </div>

      <label class="block text-sm">
        {{ t("email") }}
        <input
          v-model="email"
          type="email"
          required
          autocomplete="email"
          class="mt-1 w-full border rounded px-3 py-2 bg-transparent"
        />
      </label>

      <label class="block text-sm">
        {{ t("password") }}
        <input
          v-model="password"
          type="password"
          required
          minlength="8"
          autocomplete="current-password"
          class="mt-1 w-full border rounded px-3 py-2 bg-transparent"
        />
      </label>

      <label v-if="mode === 'register'" class="block text-sm">
        {{ t("heightCm") }} ({{ t("optional") }})
        <input
          v-model.number="heightCm"
          type="number"
          min="50"
          max="250"
          step="0.1"
          class="mt-1 w-full border rounded px-3 py-2 bg-transparent"
        />
      </label>

      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

      <button
        type="submit"
        :disabled="loading"
        class="w-full py-2 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 disabled:opacity-50"
      >
        {{ mode === "login" ? t("login") : t("register") }}
      </button>
    </form>
  </div>
</template>
