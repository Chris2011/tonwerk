<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwDialog, TwInfoTip, TwPageHeader } from '@/shared/ui';
import TunerBar from './TunerBar.vue';
import TunerHeadstock from './TunerHeadstock.vue';
import TunerCustomTuning from './TunerCustomTuning.vue';
import TunerNeedle from './TunerNeedle.vue';
import TunerOptions from './TunerOptions.vue';
import TunerStrings from './TunerStrings.vue';
import TunerStrobe from './TunerStrobe.vue';
import TunerTrace from './TunerTrace.vue';
import { CUSTOM, TRACE_LENGTH, useTuner } from './useTuner';

const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const theory = ctx.services.get('theory');
const tuner = useTuner(ctx);
const {
  tuningId,
  tuning,
  instrument,
  activeMode,
  pro,
  showScale,
  showTrace,
  display,
  trace,
  status,
  error,
  frequency,
  target,
  tuned,
  allTuned,
} = tuner;
const optionsOpen = shallowRef(false);

// The own tuning is a pro option (still listed when it is the current choice).
const customId = computed(() => `${CUSTOM}${instrument.value}`);
const tuningIds = computed(() => [
  ...theory.tuningsOf(instrument.value).map((x) => x.id),
  ...(pro.value || tuningId.value === customId.value ? [customId.value] : []),
]);
const notes = computed(() => tuning.value.strings.map((m) => theory.noteName(m)));
const listening = computed(() => status.value === 'listening');
// Highlight: the detected string in auto mode, the chosen one in manual mode.
const activeString = computed(() => (activeMode.value === 'manual' ? tuner.selectedString.value : (target.value?.stringIndex ?? null)));

// Words plus an arrow for the direction to turn: too low → tune up, too high → tune down.
// `frame` rings the display green while the string is in tune.
const GUIDANCE = {
  idle: { icon: '', key: '', tone: '', frame: '' },
  waiting: { icon: '', key: 'tuner.play', tone: 'opacity-70', frame: '' },
  reference: { icon: '🔊', key: 'tuner.referencePlaying', tone: 'opacity-70', frame: '' },
  inTune: { icon: '✓', key: 'tuner.inTune', tone: 'text-success', frame: 'ring-4 ring-success' },
  low: { icon: '↑', key: 'tuner.tuneUp', tone: 'text-warning', frame: '' },
  high: { icon: '↓', key: 'tuner.tuneDown', tone: 'text-warning', frame: '' },
} as const;
const state = computed<keyof typeof GUIDANCE>(() => {
  if (!listening.value) {
    return 'idle';
  }
  if (tuner.referencePlaying.value) {
    return 'reference';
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
      <TunerBar
        v-model:instrument="instrument"
        v-model:tuning-id="tuningId"
        :instruments="theory.INSTRUMENTS"
        :tuning-ids="tuningIds"
        @options="optionsOpen = true"
      />
      <TwDialog v-model:open="optionsOpen" :label="t('tuner.options.title')" :close-label="t('tuner.options.close')">
        <TunerOptions :tuner="tuner" :pro="pro" @close="optionsOpen = false" />
      </TwDialog>
      <TunerCustomTuning
        v-if="tuningId.startsWith(CUSTOM)"
        :strings="tuning.strings"
        :standard="tuner.standardStrings.value"
        :note-name="theory.noteName"
        @change="tuner.setCustomString"
      />

      <TwCard class="p-6 text-center transition-shadow" :class="guidance.frame" data-testid="tuner-display" data-tour="tuner-display">
        <TunerHeadstock
          v-if="display === 'headstock'"
          :instrument="instrument"
          :notes="notes"
          :pitches="tuning.strings"
          :active="activeString"
          :tuned="tuned"
          :cents="target?.cents ?? null"
          :in-tune="target?.inTune"
          :labels="showScale"
          :target="target?.stringIndex == null ? null : target.name"
          :hint="guidance.icon"
          class="mb-2"
          @play="tuner.playString"
        />
        <TunerStrobe
          v-else-if="pro && tuner.meter.value === 'strobe'"
          :cents="target?.cents ?? null"
          :in-tune="target?.inTune"
          class="mb-2"
        />
        <TunerNeedle
          v-else
          :cents="target?.cents ?? null"
          :in-tune="target?.inTune"
          :labels="showScale"
          :target="target?.stringIndex == null ? null : target.name"
          :numbers="pro"
          data-testid="tuner-scale"
        />
        <p class="font-display text-6xl font-semibold" data-testid="tuner-note">{{ target?.name ?? '–' }}</p>
        <p class="min-h-7 text-lg tabular-nums opacity-80" data-testid="tuner-frequency">
          {{ frequency ? `${frequency.toFixed(1)} Hz` : '' }}
        </p>
        <p class="mt-2 min-h-8 text-xl font-medium" :class="guidance.tone" aria-live="polite" data-testid="tuner-guidance">
          <span v-if="guidance.icon" class="mr-1.5" aria-hidden="true">{{ guidance.icon }}</span
          >{{ guidance.key && t(guidance.key) }}
        </p>
        <!-- Pro mode keeps the line's room even while silent, so nothing below moves when a note comes. -->
        <p
          v-if="pro"
          class="mt-1 min-h-5 text-sm tabular-nums opacity-70"
          :class="{ invisible: !target }"
          :aria-hidden="!target"
          data-testid="tuner-details"
        >
          {{ centsText }}
          <TwInfoTip :title="t('tuner.terms.cent.title')" :text="t('tuner.terms.cent.text')" />
        </p>
        <TunerTrace v-if="showTrace" :values="trace" :length="TRACE_LENGTH" class="mt-4" data-testid="tuner-trace" />
      </TwCard>

      <TunerStrings v-if="display === 'buttons'" :notes="notes" :active="activeString" :tuned="tuned" @play="tuner.playString" />

      <TwButton
        size="lg"
        block
        :variant="listening ? 'default' : 'primary'"
        :disabled="status === 'starting'"
        data-testid="tuner-toggle"
        data-tour="tuner-start"
        @click="listening ? tuner.stop() : tuner.start()"
      >
        {{ listening ? t('tuner.stop') : status === 'starting' ? t('tuner.starting') : t('tuner.start') }}
      </TwButton>
      <!-- One fixed place below everything for messages: when one appears, nothing above it moves. -->
      <div class="min-h-16" aria-live="polite" data-testid="tuner-status">
        <TwAlert v-if="error" tone="error" icon="🎤">{{ error }}</TwAlert>
        <TwAlert v-else-if="allTuned" tone="success" icon="🎉" data-testid="tuner-all-tuned">{{ t('tuner.allTuned') }}</TwAlert>
        <p v-else-if="!listening" class="pt-2 text-center text-sm opacity-70">{{ t('tuner.micHint') }}</p>
      </div>
    </div>
  </section>
</template>
