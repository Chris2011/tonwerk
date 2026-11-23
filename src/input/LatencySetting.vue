<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServices } from '@/app/services';
import { useSettings } from '@/settings/settingsStore';
import { TwButton, TwInfoTip } from '@/shared/ui';

/** Settings section: measure the delay from speaker to microphone (a few clicks, about five seconds). */
const { run } = useServices();
const settings = useSettings();
const { t } = useI18n();
const measuring = shallowRef(false);

async function measure(): Promise<void> {
  measuring.value = true;
  await run('input.measureLatency');
  measuring.value = false;
}
</script>

<template>
  <fieldset class="fieldset" data-testid="latency-setting">
    <legend class="fieldset-legend text-base">
      {{ t('latency.label') }} (<TwInfoTip :title="t('latency.term.title')" :text="t('latency.term.text')" />)
    </legend>
    <p class="text-sm opacity-70">{{ t('latency.text') }}</p>
    <div class="mt-2 flex flex-wrap items-center gap-3">
      <TwButton :disabled="measuring" data-testid="latency-measure" @click="measure">
        {{ measuring ? t('latency.measuring') : t('latency.measure') }}
      </TwButton>
      <span class="min-w-32 text-sm tabular-nums" data-testid="latency-value">
        {{ settings.latencyMs === null ? t('latency.none') : t('latency.value', { ms: settings.latencyMs }) }}
      </span>
    </div>
  </fieldset>
</template>
