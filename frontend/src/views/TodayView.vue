<script setup lang="ts">
import AppHeader from "../components/AppHeader.vue";
import DailyLogCard from "../components/DailyLogCard.vue";
import WeightCard from "../components/WeightCard.vue";
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <AppHeader />
    <main class="mx-auto max-w-5xl space-y-4 px-4 pb-28 pt-5 sm:space-y-6 sm:px-6 sm:pb-10 sm:pt-8 md:pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <DailyLogCard style="--card-radius: 1.75rem" />
      <WeightCard class="lg:max-w-2xl" />
    </main>
  </div>
</template>
