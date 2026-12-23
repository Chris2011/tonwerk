<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwDialog, TwInfoTip, TwPageHeader } from '@/shared/ui';
import TunerBar from './TunerBar.vue';
import TunerHeadstock from './TunerHeadstock.vue';
import TunerCustomTuning from './TunerCustomTuning.vue';
import TunerNeedle from './TunerNeedle.vue';
import TunerOptions from './TunerOptions.vue';
import TunerStrings from './TunerStrings.vue';
import TunerStrobe from './TunerStrobe.vue';
import { useGuidance } from './tunerGuidance';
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
const notes = computed(() => tuning.value.strings.map((m) => showNote(theory.noteName(m))));
const listening = computed(() => status.value === 'listening');

/** "Start" and "Stop" are two buttons in two places: the keyboard focus moves on to the one that is there now. */
const startButton = useTemplateRef<InstanceType<typeof TwButton>>('startButton');
const stopButton = useTemplateRef<InstanceType<typeof TwButton>>('stopButton');
async function toggle(): Promise<void> {
  if (listening.value) {
    tuner.stop();
  } else {
    await tuner.start();
  }
  await nextTick();
  (stopButton.value ?? startButton.value)?.$el.focus({ preventScroll: true });
}
// Highlight: the detected string in auto mode, the chosen one in manual mode.
const activeString = computed(() => (activeMode.value === 'manual' ? tuner.selectedString.value : (target.value?.stringIndex ?? null)));

const guidance = useGuidance(tuner);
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
        :note-name="(midi: number) => showNote(theory.noteName(midi))"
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
        <!-- Until it listens there is no note to show: its place holds the button, in sight on every screen. -->
        <div class="min-h-24">
          <template v-if="listening">
            <p class="font-display text-6xl font-semibold" data-testid="tuner-note">{{ target ? showNote(target.name) : '–' }}</p>
            <p class="min-h-7 text-lg tabular-nums opacity-80" data-testid="tuner-frequency">
              {{ frequency ? `${frequency.toFixed(1)} Hz` : '' }}
            </p>
          </template>
          <template v-else>
            <TwButton
              ref="startButton"
              size="lg"
              block
              variant="primary"
              :disabled="status === 'starting'"
              data-testid="tuner-toggle"
              data-tour="tuner-start"
              @click="toggle"
            >
              {{ status === 'starting' ? t('tuner.starting') : t('tuner.start') }}
            </TwButton>
            <div class="mt-2" aria-live="polite" data-testid="tuner-status">
              <TwAlert v-if="error" tone="error" icon="🎤">{{ error }}</TwAlert>
              <p v-else class="text-sm opacity-70">{{ t('tuner.micHint') }}</p>
            </div>
          </template>
        </div>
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

      <TwButton v-if="listening" ref="stopButton" size="lg" block data-testid="tuner-toggle" @click="toggle">{{
        t('tuner.stop')
      }}</TwButton>
      <!-- Below everything: when the message appears, nothing above it moves. -->
      <div class="min-h-16" aria-live="polite">
        <TwAlert v-if="allTuned" tone="success" icon="🎉" data-testid="tuner-all-tuned">{{ t('tuner.allTuned') }}</TwAlert>
      </div>
    </div>
  </section>
</template>
