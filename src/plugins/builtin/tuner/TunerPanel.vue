<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote, type PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import TunerNeedle from './TunerNeedle.vue';
import TunerStrings from './TunerStrings.vue';
import type { Tuning } from './tunerTarget';
import { useGuidance } from './tunerGuidance';
import { useTuner } from './useTuner';

/**
 * The tuner in small, for other plugins to embed (service `tuner`): start, gauge, note, what to do, strings.
 * Uses the same choices as the tuner page; `instrument` picks one for the occasion (e.g. the assistant).
 * Emits `all-tuned` once every string was held in tune.
 */
const { ctx, instrument } = defineProps<{ ctx: PluginContext; instrument?: Tuning['instrument'] }>();
const emit = defineEmits<{ allTuned: [] }>();
const { t } = useI18n();
const theory = ctx.services.get('theory');
const tuner = useTuner(ctx);
const guidance = useGuidance(tuner);

void tuner.ready.then(() => {
  if (instrument && tuner.instrument.value !== instrument) {
    tuner.instrument.value = instrument;
  }
});
watch(tuner.allTuned, (all) => all && emit('allTuned'));

const notes = computed(() => tuner.tuning.value.strings.map((m) => showNote(theory.noteName(m))));
const target = tuner.target;
const listening = computed(() => tuner.status.value === 'listening');
const BUTTONS = {
  idle: { variant: 'primary', label: 'tuner.start' },
  starting: { variant: 'primary', label: 'tuner.starting' },
  listening: { variant: 'default', label: 'tuner.stop' },
} as const;
const button = computed(() => BUTTONS[tuner.status.value]);
/** The line under the button: an error, the "all tuned" praise, or nothing. */
const MESSAGES = {
  error: () => ({ tone: 'text-error', text: tuner.error.value }),
  allTuned: () => ({ tone: 'text-success', text: t('tuner.allTuned') }),
  none: () => ({ tone: '', text: '' }),
} as const;
const message = computed(() => {
  if (tuner.error.value) {
    return MESSAGES.error();
  }
  return tuner.allTuned.value ? MESSAGES.allTuned() : MESSAGES.none();
});
</script>

<template>
  <div class="space-y-3 text-center" data-testid="tuner-panel">
    <div class="rounded-box p-2 transition-shadow" :class="guidance.frame">
      <!-- Smaller than on the tuner page, so the panel fits into other pages. -->
      <div class="mx-auto max-w-56">
        <TunerNeedle :cents="target?.cents ?? null" :in-tune="target?.inTune" :target="target?.stringIndex == null ? null : target.name" />
      </div>
      <p class="font-display text-4xl font-semibold" data-testid="tuner-note">{{ target ? showNote(target.name) : '–' }}</p>
      <p class="min-h-7 font-medium" :class="guidance.tone" aria-live="polite" data-testid="tuner-guidance">
        <span v-if="guidance.icon" class="mr-1.5" aria-hidden="true">{{ guidance.icon }}</span
        >{{ guidance.key && t(guidance.key) }}
      </p>
    </div>
    <TunerStrings :notes="notes" :active="target?.stringIndex ?? null" :tuned="tuner.tuned.value" @play="tuner.playString" />
    <TwButton
      :variant="button.variant"
      :disabled="tuner.status.value === 'starting'"
      data-testid="tuner-toggle"
      @click="listening ? tuner.stop() : tuner.start()"
    >
      {{ t(button.label) }}
    </TwButton>
    <!-- Always there, so nothing moves when a message comes. -->
    <p class="min-h-5 text-sm" :class="message.tone" aria-live="polite" data-testid="tuner-panel-status">{{ message.text }}</p>
  </div>
</template>
