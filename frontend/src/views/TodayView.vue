<script setup lang="ts">
import AppHeader from "../components/AppHeader.vue";
import DailyLogCard from "../components/DailyLogCard.vue";
import WeightCard from "../components/WeightCard.vue";
import StatsCard from "../components/StatsCard.vue";
import TransferCard from "../components/TransferCard.vue";
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <AppHeader />
    <main class="mx-auto max-w-5xl space-y-4 px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-5 sm:space-y-6 sm:px-6 sm:pt-8">
      <div class="grid gap-4 sm:gap-6 lg:grid-cols-5">
        <DailyLogCard class="lg:col-span-5" style="--card-radius: 1.75rem" />
        <WeightCard class="lg:col-span-2" />
        <StatsCard class="lg:col-span-3" />
      </div>
      <TransferCard />
    </main>
  </div>
</template>
