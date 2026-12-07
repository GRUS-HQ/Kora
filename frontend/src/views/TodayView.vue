<script setup lang="ts">
import AppHeader from "../components/AppHeader.vue";
import DailyLogCard from "../components/DailyLogCard.vue";
import WeightCard from "../components/WeightCard.vue";
import StatsCard from "../components/StatsCard.vue";
import TransferCard from "../components/TransferCard.vue";
</script>

<template>
  <div class="min-h-screen bg-neutral-100 dark:bg-neutral-900">
    <AppHeader />
    <main class="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div class="grid gap-5 lg:grid-cols-2">
        <DailyLogCard class="lg:col-span-2" />
        <WeightCard />
        <StatsCard />
      </div>
      <TransferCard />
    </main>
  </div>
</template>
