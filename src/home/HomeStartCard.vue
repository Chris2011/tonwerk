<script setup lang="ts">
import { computedAsync } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { byOrder } from '@/shared/contributions';
import { tr } from '@/shared/i18n/i18n';
import { TwStartCard } from '@/shared/ui';
import { homeStarts, pickStart, type HomeStart } from './homeStarts';

/** The big card on top of the home page: go on where you left off, or a first thing to do. */
const { t } = useI18n();
/** One plugin's failure must not cost the others their card. */
const ask = async (start: HomeStart) => {
  try {
    return await start.offer();
  } catch {
    return undefined;
  }
};
const start = computedAsync(async () => pickStart(await Promise.all(byOrder(homeStarts).map(ask))), undefined);
</script>

<template>
  <TwStartCard
    v-if="start"
    class="mb-6"
    :label="t(start.since ? 'home.continue' : 'home.start')"
    :icon="start.icon"
    :title="tr(start.title)"
    :text="start.text && tr(start.text)"
    :action="tr(start.action)"
    data-testid="home-start"
    @go="start.open()"
  />
</template>
