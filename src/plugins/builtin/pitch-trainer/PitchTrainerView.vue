<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwSegmentedControl, TwSelect } from '@/shared/ui';
import PitchMeter from './PitchMeter.vue';
import { LEVELS, RANGES, ROUND, toleranceOf } from './trainer';
import { usePitchTrainer } from './usePitchTrainer';

/** Hit the note: hear it, sing or play it, hold it. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const trainer = usePitchTrainer(ctx);

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const nameOf = (midi: number) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
const levels = computed(() => LEVELS.map((value) => ({ value, label: t(`pitch-trainer.levels.${value}`) })));
const ranges = computed(() => Object.keys(RANGES).map((value) => ({ value, label: t(`pitch-trainer.ranges.${value}`) })));
const busy = computed(() => trainer.status.value !== 'idle' && trainer.status.value !== 'done');
/** What to sing now, in words. */
const ask = computed(() => {
  const task = trainer.task.value;
  const target = trainer.target.value;
  if (!task || target === undefined) {
    return '';
  }
  if (task.interval !== undefined) {
    return t(`pitch-trainer.ask.interval.${Math.abs(task.interval)}`, {
      dir: t(task.interval > 0 ? 'pitch-trainer.ask.up' : 'pitch-trainer.ask.down'),
      from: nameOf(task.hear[0]!),
    });
  }
  if (task.targets.length > 1) {
    return t('pitch-trainer.ask.phrase', { n: trainer.step.value + 1, of: task.targets.length });
  }
  return t(task.anyOctave ? 'pitch-trainer.ask.octave' : 'pitch-trainer.ask.note', { name: nameOf(target) });
});
const last = computed(() => trainer.results.value.at(-1));
</script>

<template>
  <section class="mx-auto max-w-xl space-y-6 pb-20" data-testid="pitch-trainer">
    <TwPageHeader :title="t('pitch-trainer.page.title')" :subtitle="t('pitch-trainer.page.subtitle')" />
    <TwCard>
      <div class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <TwSelect
            v-model="trainer.range.value"
            :options="ranges"
            :label="t('pitch-trainer.range')"
            :disabled="busy"
            data-testid="pitch-range"
          />
          <TwSegmentedControl
            v-model="trainer.level.value"
            :options="levels"
            :label="t('pitch-trainer.level')"
            test-id-prefix="pitch-level"
          />
        </div>
        <TwButton v-if="!busy" size="lg" block variant="primary" data-testid="pitch-start" @click="trainer.start()">
          {{ t(trainer.status.value === 'done' ? 'pitch-trainer.again' : 'pitch-trainer.start') }}
        </TwButton>
        <TwAlert v-if="trainer.error.value" tone="error">{{ trainer.error.value }}</TwAlert>
      </div>
    </TwCard>

    <TwCard v-if="busy && trainer.task.value" data-testid="pitch-task">
      <div class="space-y-4 text-center">
        <p class="text-sm opacity-70">{{ t('pitch-trainer.round', { n: trainer.results.value.length + 1, of: ROUND }) }}</p>
        <p class="font-display text-2xl font-semibold" data-testid="pitch-ask">{{ ask }}</p>
        <p v-if="trainer.status.value === 'playing'" class="opacity-70">🔊 {{ t('pitch-trainer.listen') }}</p>
        <PitchMeter v-else :cents="trainer.cents.value" :tolerance="toleranceOf(trainer.level.value)" :held="trainer.held.value" />
        <div class="flex justify-center gap-2">
          <TwButton
            size="sm"
            variant="outline"
            :disabled="trainer.status.value === 'playing'"
            data-testid="pitch-hear"
            @click="trainer.hear()"
            >🔊 {{ t('pitch-trainer.hear') }}</TwButton
          >
          <TwButton size="sm" variant="ghost" data-testid="pitch-skip" @click="trainer.skip()">{{ t('pitch-trainer.skip') }}</TwButton>
          <TwButton size="sm" variant="ghost" data-testid="pitch-stop" @click="trainer.stop()">{{ t('pitch-trainer.stop') }}</TwButton>
        </div>
        <p v-if="last" class="text-sm" :class="last.hit ? 'text-success' : 'opacity-70'" data-testid="pitch-last">
          {{
            last.hit
              ? t('pitch-trainer.hit')
              : last.off !== undefined
                ? t('pitch-trainer.missBy', { cents: Math.round(last.off) })
                : t('pitch-trainer.miss')
          }}
        </p>
      </div>
    </TwCard>

    <TwCard v-if="trainer.status.value === 'done'" data-testid="pitch-done">
      <p class="text-center text-xl font-semibold">{{ t('pitch-trainer.done', { hits: trainer.hits.value, of: ROUND }) }}</p>
    </TwCard>
  </section>
</template>
