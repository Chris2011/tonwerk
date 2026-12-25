<script setup lang="ts">
import { computedAsync } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { persisted, timelineOf, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwInput, TwPageHeader, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import type { ExportPart, ExportResult } from './exportAudio';
import { canOpus, KBPS, QUALITIES, type Quality } from './lossy';
import type { AudioFormat, WavBits } from './wav';

/** How the open song is exported: all or a part, format and bits, loudness, one file per track or not. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();

const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const chosenFormat = persisted<AudioFormat>(ctx.storage, 'format', 'wav');
const opus = computedAsync(canOpus, false);
const LABELS: Record<AudioFormat, string> = { wav: 'WAV', flac: 'FLAC', mp3: 'MP3', ogg: 'OGG', opus: 'Opus' };
const formats = computed(() =>
  (Object.keys(LABELS) as AudioFormat[])
    .filter((value) => value !== 'opus' || opus.value)
    .filter((value) => (value !== 'ogg' && value !== 'opus') || pro.value || chosenFormat.value === value)
    .map((value) => ({ value, label: LABELS[value] })),
);
/** Opus chosen once, in a browser that has none: WAV. */
const format = computed<AudioFormat>({
  get: () => (formats.value.some((f) => f.value === chosenFormat.value) ? chosenFormat.value : 'wav'),
  set: (value) => (chosenFormat.value = value),
});
const lossy = computed(() => (format.value === 'wav' || format.value === 'flac' ? undefined : KBPS[format.value]));
const quality = persisted<Quality>(ctx.storage, 'quality', 'good');
const qualities = computed(() => QUALITIES.map((value) => ({ value, label: t(`export-audio.qualities.${value}.name`) })));
const bits = persisted(ctx.storage, 'bits', '24');
/** FLAC knows no 32 bits. */
const depth = computed({
  get: () => (format.value === 'flac' && bits.value === '32' ? '24' : bits.value),
  set: (value) => (bits.value = value),
});
const stems = persisted(ctx.storage, 'stems', false);
/** The loudness to bring the mix to (LUFS), or `off`. */
const target = persisted(ctx.storage, 'target', 'off');
/** What only professionals ask for stays out of simple mode – unless it is chosen. */
const shown = (value: string, special: string, chosen: string) => value !== special || pro.value || chosen === special;
const targets = computed(() =>
  ['off', '-14', '-16', '-23']
    .filter((value) => shown(value, '-23', target.value))
    .map((value) => ({ value, label: t(`export-audio.targets.${value}.name`) })),
);
const fixed = (n: number) => (n === -Infinity ? '−∞' : n.toFixed(1).replace('-', '−'));
const options = computed(() =>
  ['16', '24', '32']
    .filter((value) => (value !== '32' || format.value !== 'flac') && shown(value, '32', depth.value))
    .map((value) => ({ value, label: t(`export-audio.bits.${value}`), title: t(`export-audio.bitsHint.${value}`) })),
);
const project = computed(() => ctx.project.get());

// what of it: all, the loop, a part with a name – and from bar to bar in pro mode
const timeline = computed(() => timelineOf(project.value));
const loop = ctx.services.get('audio').song.loop;
const bars = shallowRef({ from: '1', to: '4' });
const named = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);
const barsOf = (startTick: number, endTick: number) => named(timeline.value.bar(startTick) + 1, timeline.value.bar(endTick - 1) + 1);
const parts = computed(() => [
  { value: 'all', label: t('export-audio.part.all') },
  ...(loop ? [{ value: 'loop', label: t('export-audio.part.loop', { bars: barsOf(loop.startTick, loop.endTick) }) }] : []),
  ...project.value.sections.map((s) => ({ value: s.id, label: s.name })),
  ...(pro.value ? [{ value: 'bars', label: t('export-audio.part.bars') }] : []),
]);
const picked = shallowRef('all');
/** Back in simple mode the bars are no choice any more. */
const choice = computed({
  get: () => (parts.value.some((p) => p.value === picked.value) ? picked.value : 'all'),
  set: (value) => (picked.value = value),
});
/** The part to export; undefined: all of it; null: the bars typed make none. */
const part = computed((): ExportPart | undefined | null => {
  if (choice.value === 'loop') {
    return { ...loop!, name: barsOf(loop!.startTick, loop!.endTick) };
  }
  if (choice.value === 'bars') {
    const from = Number(bars.value.from);
    const to = Number(bars.value.to);
    return Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from
      ? { startTick: timeline.value.barStart(from - 1), endTick: timeline.value.barStart(to), name: named(from, to) }
      : null;
  }
  const section = project.value.sections.find((s) => s.id === choice.value);
  return section && { startTick: section.startTick, endTick: section.endTick, name: section.name };
});
const busy = shallowRef(false);
const done = shallowRef<ExportResult>();

async function start(): Promise<void> {
  busy.value = true;
  done.value = undefined;
  const result = await ctx.commands.execute<ExportResult>('export-audio.save', {
    format: format.value,
    part: part.value ?? undefined,
    bits: Number(depth.value) as WavBits,
    quality: quality.value,
    stems: stems.value,
    target: target.value === 'off' ? undefined : Number(target.value),
  });
  busy.value = false;
  if (result.ok) {
    done.value = result.value;
  } else {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
</script>

<template>
  <section class="max-w-xl" data-testid="export-audio">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('export-audio.back') }}</TwButton>
    <TwPageHeader :title="t('export-audio.title', { title: project.title })" :subtitle="t('export-audio.subtitle')" />
    <TwCard>
      <div class="space-y-5">
        <div v-if="parts.length > 1" class="space-y-2">
          <p class="text-sm font-semibold">{{ t('export-audio.part.title') }}</p>
          <div class="flex flex-wrap items-center gap-2">
            <TwSelect v-model="choice" :options="parts" :label="t('export-audio.part.title')" data-testid="export-part" />
            <template v-if="choice === 'bars'">
              <span v-for="end in ['from', 'to'] as const" :key="end" class="w-16">
                <TwInput
                  :model-value="bars[end]"
                  inputmode="numeric"
                  :aria-label="t(`export-audio.part.${end}`)"
                  :data-testid="`export-${end}`"
                  @update:model-value="bars = { ...bars, [end]: $event }"
                />
              </span>
            </template>
          </div>
        </div>
        <div class="space-y-2">
          <p class="text-sm font-semibold">{{ t('export-audio.format') }}</p>
          <TwSegmentedControl v-model="format" :options="formats" :label="t('export-audio.format')" test-id-prefix="export-format" />
          <p class="text-sm opacity-70">{{ t(`export-audio.formats.${format}`) }}</p>
        </div>
        <div class="space-y-2">
          <p class="text-sm font-semibold">{{ t('export-audio.quality') }}</p>
          <template v-if="lossy">
            <TwSegmentedControl v-model="quality" :options="qualities" :label="t('export-audio.quality')" test-id-prefix="export-quality" />
            <p class="text-sm opacity-70">
              {{ t(`export-audio.qualities.${quality}.text`) }}
              <template v-if="pro">{{ t('export-audio.kbps', { n: lossy[quality] }) }}</template>
            </p>
          </template>
          <template v-else>
            <TwSegmentedControl v-model="depth" :options="options" :label="t('export-audio.quality')" test-id-prefix="export-bits" />
            <p class="text-sm opacity-70">{{ t(`export-audio.bitsHint.${depth}`) }}</p>
          </template>
        </div>
        <div class="space-y-2">
          <p class="text-sm font-semibold">{{ t('export-audio.loudness') }}</p>
          <TwSegmentedControl v-model="target" :options="targets" :label="t('export-audio.loudness')" test-id-prefix="export-target" />
          <p class="text-sm opacity-70">{{ t(`export-audio.targets.${target}.text`) }}</p>
        </div>
        <TwToggle v-model="stems" :label="t('export-audio.stems')" data-testid="export-stems" />
        <TwButton variant="primary" size="lg" block :disabled="busy || part === null" data-testid="export-start" @click="start">
          {{ t(busy ? 'export-audio.busy' : 'export-audio.start') }}
        </TwButton>
      </div>
    </TwCard>
    <TwAlert v-if="done" class="mt-4" :tone="done.clipped ? 'info' : 'success'" role="status" data-testid="export-done">
      {{ t('export-audio.done', { n: done.files }, done.files) }}
      <template v-if="done.clipped"> {{ t(pro ? 'export-audio.clipped' : 'export-audio.clippedPlain') }}</template>
      <template v-if="done.short > 0.1"> {{ t('export-audio.short', { db: fixed(done.short) }) }}</template>
    </TwAlert>
    <TwCard v-if="done && done.loudness.integrated !== -Infinity" class="mt-4" data-testid="export-loudness">
      <dl class="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt>{{ t('export-audio.measured.integrated') }}</dt>
        <dd class="text-end font-semibold">{{ fixed(done.loudness.integrated) }} LUFS</dd>
        <template v-if="pro">
          <dt>{{ t('export-audio.measured.range') }}</dt>
          <dd class="text-end">{{ fixed(done.loudness.range) }} LU</dd>
          <dt>{{ t('export-audio.measured.truePeak') }}</dt>
          <dd class="text-end">{{ fixed(done.loudness.truePeak) }} dBTP</dd>
        </template>
      </dl>
    </TwCard>
  </section>
</template>
