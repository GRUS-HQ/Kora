<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { api, setToken, ApiError } from "../api";
import { t, locale, setLocale, type Locale } from "../i18n";
import AppIcon from "../components/AppIcon.vue";
import DayRing from "../components/DayRing.vue";
import KoraMark from "../components/KoraMark.vue";
import { METRICS, stripUnit } from "../metrics";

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
		localStorage.setItem("kora_email", email.value);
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

// ---- Presentation only ----
const ringSegments = METRICS.map((m) => ({ key: m.field, color: m.color, filled: true }));
</script>

<template>
  <div class="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
    <!-- Brand panel (desktop) -->
    <aside class="on-dark-metrics relative hidden flex-col justify-between overflow-hidden bg-panel p-12 text-on-panel lg:flex xl:p-16">
      <div class="flex items-center gap-3">
        <KoraMark :size="40" />
        <span class="font-display text-2xl font-bold tracking-tight">{{ t("appName") }}</span>
      </div>

      <div>
        <DayRing :segments="ringSegments" :size="232" :stroke-width="9" intro />
        <p class="mt-10 max-w-md font-display text-5xl font-semibold leading-[1.05] tracking-tight">
          {{ t("tagline") }}
        </p>
      </div>

      <ul class="grid max-w-md grid-cols-2 gap-x-6 gap-y-3 text-sm font-medium text-on-panel/80">
        <li v-for="m in METRICS" :key="m.field" class="flex items-center gap-2.5">
          <span class="size-2.5 rounded-full" :style="{ background: m.color }" aria-hidden="true" />
          {{ stripUnit(t(m.labelKey)) }}
        </li>
      </ul>
    </aside>

    <!-- Form -->
    <main class="flex flex-col px-5 py-5 sm:px-10 sm:py-8">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5 lg:invisible">
          <KoraMark :size="34" />
          <span class="font-display text-xl font-bold tracking-tight text-ink">{{ t("appName") }}</span>
        </div>
        <select
          :value="locale"
          :aria-label="t('language')"
          class="!py-1.5 text-sm font-semibold"
          @change="setLocale(($event.target as HTMLSelectElement).value as Locale)"
        >
          <option value="pt-PT">PT</option>
          <option value="en">EN</option>
        </select>
      </div>

      <div class="flex flex-1 items-center justify-center py-8">
        <div class="w-full max-w-sm">
          <h1 class="sr-only">{{ t("appName") }}</h1>
          <p class="mb-6 text-center font-display text-2xl font-semibold leading-tight tracking-tight text-ink lg:hidden">
            {{ t("tagline") }}
          </p>

          <form class="card space-y-5 p-6 sm:p-7" style="--card-radius: 1.5rem" @submit.prevent="submit">
            <div class="segmented grid w-full grid-cols-2" role="group">
              <button type="button" :aria-pressed="mode === 'login'" @click="mode = 'login'">
                {{ t("login") }}
              </button>
              <button type="button" :aria-pressed="mode === 'register'" @click="mode = 'register'">
                {{ t("register") }}
              </button>
            </div>

            <label class="block">
              <span class="field-label mb-1.5">{{ t("email") }}</span>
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
                class="w-full !py-2.5"
              />
            </label>

            <label class="block">
              <span class="field-label mb-1.5">{{ t("password") }}</span>
              <input
                v-model="password"
                name="password"
                type="password"
                required
                minlength="8"
                :autocomplete="mode === 'register' ? 'new-password' : 'current-password'"
                class="w-full !py-2.5"
              />
            </label>

            <label v-if="mode === 'register'" class="block">
              <span class="field-label mb-1.5">
                {{ t("heightCm") }} <span class="font-normal text-ink-3">({{ t("optional") }})</span>
              </span>
              <input
                v-model.number="heightCm"
                name="height_cm"
                type="number"
                min="50"
                max="250"
                step="0.1"
                inputmode="decimal"
                class="w-full !py-2.5"
              />
            </label>

            <p
              v-if="error"
              role="alert"
              class="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger"
            >
              <AppIcon name="alert" :size="16" class="mt-0.5 shrink-0" />
              {{ error }}
            </p>

            <button type="submit" :disabled="loading" :aria-busy="loading" class="btn btn-primary w-full">
              {{ loading ? "…" : mode === "login" ? t("login") : t("register") }}
            </button>
          </form>
        </div>
      </div>
    </main>
  </div>
</template>
