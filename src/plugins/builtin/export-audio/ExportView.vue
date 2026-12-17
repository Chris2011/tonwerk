<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { persisted, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwSegmentedControl, TwToggle } from '@/shared/ui';
import type { ExportResult } from './exportAudio';
import type { WavBits } from './wav';

/** How the open song is exported: bits, one file per track or not. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();

const bits = persisted(ctx.storage, 'bits', '24');
const stems = persisted(ctx.storage, 'stems', false);
/** The loudness to bring the mix to (LUFS), or `off`. */
const target = persisted(ctx.storage, 'target', 'off');
const targets = computed(() => ['off', '-14', '-16', '-23'].map((value) => ({ value, label: t(`export-audio.targets.${value}.name`) })));
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const fixed = (n: number) => (n === -Infinity ? '−∞' : n.toFixed(1).replace('-', '−'));
const options = computed(() =>
  ['16', '24', '32'].map((value) => ({ value, label: t(`export-audio.bits.${value}`), title: t(`export-audio.bitsHint.${value}`) })),
);
const project = computed(() => ctx.project.get());
const busy = shallowRef(false);
const done = shallowRef<ExportResult>();

async function start(): Promise<void> {
  busy.value = true;
  done.value = undefined;
  const result = await ctx.commands.execute<ExportResult>('export-audio.wav', {
    bits: Number(bits.value) as WavBits,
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
        <div class="space-y-2">
          <p class="text-sm font-semibold">{{ t('export-audio.quality') }}</p>
          <TwSegmentedControl v-model="bits" :options="options" :label="t('export-audio.quality')" test-id-prefix="export-bits" />
          <p class="text-sm opacity-70">{{ t(`export-audio.bitsHint.${bits}`) }}</p>
        </div>
        <div class="space-y-2">
          <p class="text-sm font-semibold">{{ t('export-audio.loudness') }}</p>
          <TwSegmentedControl v-model="target" :options="targets" :label="t('export-audio.loudness')" test-id-prefix="export-target" />
          <p class="text-sm opacity-70">{{ t(`export-audio.targets.${target}.text`) }}</p>
        </div>
        <TwToggle v-model="stems" :label="t('export-audio.stems')" data-testid="export-stems" />
        <TwButton variant="primary" size="lg" block :disabled="busy" data-testid="export-start" @click="start">
          {{ t(busy ? 'export-audio.busy' : 'export-audio.start') }}
        </TwButton>
      </div>
    </TwCard>
    <TwAlert v-if="done" class="mt-4" :tone="done.clipped ? 'info' : 'success'" role="status" data-testid="export-done">
      {{ t('export-audio.done', { n: done.files }, done.files) }}
      <template v-if="done.clipped"> {{ t('export-audio.clipped') }}</template>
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
