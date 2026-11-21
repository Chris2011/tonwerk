<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwInfoTip, TwPageHeader } from '@/shared/ui';
import TunerNeedle from './TunerNeedle.vue';
import TunerSettings from './TunerSettings.vue';
import TunerStrings from './TunerStrings.vue';
import TunerTrace from './TunerTrace.vue';
import { TRACE_LENGTH, useTuner } from './useTuner';

const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const theory = ctx.services.get('theory');
const settings = ctx.services.get('settings');
const tuner = useTuner(ctx);
const { tuningId, tuning, instrument, a4, mode, showScale, showTrace, trace, status, error, frequency, target } = tuner;

const pro = computed(() => settings.mode() === 'pro');
const tuningIds = computed(() => theory.tuningsOf(instrument.value).map((x) => x.id));
const notes = computed(() => tuning.value.strings.map((m) => theory.noteName(m)));
const listening = computed(() => status.value === 'listening');
// Highlight: the detected string in auto mode, the chosen one in manual mode.
const activeString = computed(() => (mode.value === 'manual' ? tuner.selectedString.value : (target.value?.stringIndex ?? null)));

// Words plus an arrow for the direction to turn: too low → tune up, too high → tune down.
const GUIDANCE = {
  idle: { icon: '', key: '', tone: '' },
  waiting: { icon: '', key: 'tuner.play', tone: 'opacity-70' },
  inTune: { icon: '✓', key: 'tuner.inTune', tone: 'text-success' },
  low: { icon: '↑', key: 'tuner.tuneUp', tone: 'text-warning' },
  high: { icon: '↓', key: 'tuner.tuneDown', tone: 'text-warning' },
} as const;
const state = computed<keyof typeof GUIDANCE>(() => {
  if (!listening.value) {
    return 'idle';
  }
  if (!target.value) {
    return 'waiting';
  }
  if (target.value.inTune) {
    return 'inTune';
  }
  return target.value.cents < 0 ? 'low' : 'high';
});
const guidance = computed(() => GUIDANCE[state.value]);
const centsText = computed(() => (target.value ? `${target.value.cents > 0 ? '+' : ''}${target.value.cents.toFixed(1)}` : ''));
</script>

<template>
  <section>
    <TwPageHeader :title="t('tuner.page.title')" :subtitle="t('tuner.page.subtitle')" />
    <div class="mx-auto max-w-xl space-y-6">
      <TunerSettings
        v-model:instrument="instrument"
        v-model:tuning-id="tuningId"
        v-model:mode="mode"
        v-model:a4="a4"
        v-model:show-scale="showScale"
        v-model:show-trace="showTrace"
        :instruments="theory.INSTRUMENTS"
        :tuning-ids="tuningIds"
        :pro="pro"
      />

      <TwCard class="p-6 text-center">
        <TunerNeedle :cents="target?.cents ?? null" :in-tune="target?.inTune" :labels="showScale" data-testid="tuner-scale" />
        <p class="font-display text-6xl font-semibold" data-testid="tuner-note">{{ target?.name ?? '–' }}</p>
        <p class="min-h-6 text-lg tabular-nums opacity-80" data-testid="tuner-frequency">
          {{ frequency ? `${frequency.toFixed(1)} Hz` : '' }}
        </p>
        <p class="mt-2 min-h-8 text-xl font-medium" :class="guidance.tone" aria-live="polite" data-testid="tuner-guidance">
          <span v-if="guidance.icon" class="mr-1.5" aria-hidden="true">{{ guidance.icon }}</span
          >{{ guidance.key && t(guidance.key) }}
        </p>
        <p v-if="pro && target && frequency" class="mt-1 text-sm tabular-nums opacity-70" data-testid="tuner-details">
          {{ centsText }}
          <TwInfoTip :title="t('tuner.terms.cent.title')" :text="t('tuner.terms.cent.text')" />
        </p>
        <TunerTrace v-if="showTrace" :values="trace" :length="TRACE_LENGTH" class="mt-4" data-testid="tuner-trace" />
      </TwCard>

      <TunerStrings :notes="notes" :active="activeString" @play="tuner.playString" />

      <TwAlert v-if="error" tone="error" icon="🎤">{{ error }}</TwAlert>

      <TwButton
        size="lg"
        block
        :variant="listening ? 'default' : 'primary'"
        :disabled="status === 'starting'"
        data-testid="tuner-toggle"
        @click="listening ? tuner.stop() : tuner.start()"
      >
        {{ listening ? t('tuner.stop') : status === 'starting' ? t('tuner.starting') : t('tuner.start') }}
      </TwButton>
      <p v-if="!listening && !error" class="text-center text-sm opacity-70">{{ t('tuner.micHint') }}</p>
    </div>
  </section>
</template>
