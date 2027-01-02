<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwRange, TwSelect } from '@/shared/ui';

/**
 * For the chosen recording, when the audio tools are on: louder to the top, backwards, the quiet cut out, slower or
 * faster, higher or lower – in simple mode by a step, in pro mode by any amount; and the song's tempo following a take.
 */
/** `grid`: the studio's, for simple mode (none: quarter beats). `notes`, `stems`: whether its notes can be written, and it can be taken apart. */
const { pro, busy, grid, notes, stems } = defineProps<{ pro: boolean; busy: boolean; grid: string; notes?: boolean; stems?: boolean }>();
const emit = defineEmits<{
  normalise: [targetDb: number];
  reverse: [];
  strip: [thresholdDb: number];
  tempo: [percent: number];
  pitch: [semitones: number];
  quantise: [grid: string, sensitivity: number];
  smartTempo: [sensitivity: number];
  tune: [amount: number];
  notes: [];
  stems: [];
}>();
const { t } = useI18n();

// pro mode: how loud the top is, from how quiet a part is silence
const target = shallowRef('-1');
const threshold = shallowRef('-50');
const targets = computed(() => ['-0.1', '-1', '-3', '-6'].map((v) => ({ value: v, label: t('studio.tools.top', { db: v }) })));
const percent = shallowRef('90');
const semitones = shallowRef('2');
const percents = computed(() => ['50', '75', '90', '95', '105', '110', '125', '150', '200'].map((v) => ({ value: v, label: `${v} %` })));
const steps = computed(() =>
  Array.from({ length: 25 }, (_, i) => String(i - 12))
    .filter((v) => v !== '0')
    .map((v) => ({ value: v, label: t('studio.tools.semitones', { n: Number(v) > 0 ? `+${v}` : v }) })),
);
// simple mode: how far the notes go to the right pitch, in percent
const inTune = shallowRef(100);
const quantiseGrid = shallowRef('quarter');
const sensitivity = shallowRef('1.5');
const grids = computed(() => ['bar', 'beat', 'half', 'quarter'].map((v) => ({ value: v, label: t(`studio.arrange.grid.${v}`) })));
const sensitivities = computed(() =>
  [
    ['1.2', 'soft'],
    ['1.5', 'normal'],
    ['2', 'hard'],
  ].map(([value, key]) => ({ value: value!, label: t(`studio.tools.attacks.${key}`) })),
);
const onTheBeat = () =>
  emit('quantise', pro ? quantiseGrid.value : grid === 'off' ? 'quarter' : grid, pro ? Number(sensitivity.value) : 1.5);
const thresholds = computed(() => ['-60', '-50', '-40', '-30'].map((v) => ({ value: v, label: t('studio.tools.below', { db: v }) })));
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" data-testid="studio-clip-audio-tools">
    <TwButton v-if="notes" size="sm" variant="outline" :disabled="busy" data-testid="studio-clip-transcribe" @click="emit('notes')"
      >🎼 {{ t('studio.tools.notes') }}</TwButton
    >
    <TwButton v-if="stems" size="sm" variant="outline" :disabled="busy" data-testid="studio-clip-stems" @click="emit('stems')">{{
      t('studio.tools.stems')
    }}</TwButton>
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-normalise" @click="emit('normalise', Number(target))">{{
      t('studio.tools.normalise')
    }}</TwButton>
    <TwSelect v-if="pro" v-model="target" size="sm" :options="targets" :label="t('studio.tools.targetLabel')" />
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-reverse" @click="emit('reverse')">{{
      t('studio.tools.reverse')
    }}</TwButton>
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-strip" @click="emit('strip', Number(threshold))">{{
      t('studio.tools.strip')
    }}</TwButton>
    <TwSelect v-if="pro" v-model="threshold" size="sm" :options="thresholds" :label="t('studio.tools.thresholdLabel')" />
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-quantise" @click="onTheBeat">{{
      t('studio.tools.quantise')
    }}</TwButton>
    <TwButton
      size="sm"
      variant="outline"
      :disabled="busy"
      data-testid="studio-smart-tempo"
      @click="emit('smartTempo', pro ? Number(sensitivity) : 1.5)"
      >{{ t('studio.tools.smartTempo') }}</TwButton
    >
    <template v-if="pro">
      <TwSelect v-model="quantiseGrid" size="sm" :options="grids" :label="t('studio.tools.quantiseGrid')" />
      <TwSelect v-model="sensitivity" size="sm" :options="sensitivities" :label="t('studio.tools.sensitivity')" />
    </template>
    <template v-if="pro">
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-tempo" @click="emit('tempo', Number(percent))">{{
        t('studio.tools.tempo')
      }}</TwButton>
      <TwSelect v-model="percent" size="sm" :options="percents" :label="t('studio.tools.tempoLabel')" />
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-pitch" @click="emit('pitch', Number(semitones))">{{
        t('studio.tools.pitch')
      }}</TwButton>
      <TwSelect v-model="semitones" size="sm" :options="steps" :label="t('studio.tools.pitchLabel')" />
    </template>
    <template v-else>
      <span class="flex w-48 items-center gap-2">
        <TwRange v-model="inTune" :min="10" :max="100" :step="10" :label="t('studio.tune.amount')" data-testid="studio-tune-amount" />
        <span class="w-12 text-right whitespace-nowrap tabular-nums">{{ inTune }} %</span>
      </span>
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-tune" @click="emit('tune', inTune / 100)">{{
        t('studio.tools.tune')
      }}</TwButton>
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-slower" @click="emit('tempo', 90)">{{
        t('studio.tools.slower')
      }}</TwButton>
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-faster" @click="emit('tempo', 110)">{{
        t('studio.tools.faster')
      }}</TwButton>
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-higher" @click="emit('pitch', 1)">{{
        t('studio.tools.higher')
      }}</TwButton>
      <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-lower" @click="emit('pitch', -1)">{{
        t('studio.tools.lower')
      }}</TwButton>
    </template>
  </div>
</template>
