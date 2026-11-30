<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ServiceMap } from '@/plugin-api';
import { TwButton, TwCard, TwIconButton, TwInfoTip, TwPageHeader, TwRange, TwSegmentedControl, TwToggle } from '@/shared/ui';
import { BEATS, BPM_RANGE, type MetronomeController } from './metronomeController';
import MetronomePendulum from './MetronomePendulum.vue';

/**
 * Metronome: tempo, a pendulum and a light per beat, start/stop. Simple mode stops there (4 beats a bar);
 * pro mode adds beats per bar, tap tempo and a silent, visual-only metronome. Everything goes through the controller.
 */
const { metronome, settings } = defineProps<{ metronome: MetronomeController; settings: ServiceMap['settings'] }>();
const { t } = useI18n();
const pro = computed(() => settings.mode() === 'pro');

const tempo = computed({ get: () => metronome.bpm.value, set: (v: number) => metronome.setBpm(v) });
const beatOptions = computed(() => BEATS.map((n) => ({ value: String(n), label: String(n) })));
const beats = computed({
  get: () => String(metronome.beatsPerBar.value),
  set: (v: string) => metronome.setBeatsPerBar(Number(v)),
});
/** One light per beat, numbered as you count; the first is the accent. */
const LIGHTS = {
  now: 'bg-primary text-primary-content scale-110',
  accent: 'bg-base-300 ring-2 ring-primary/50',
  other: 'bg-base-300',
} as const;
const lightOf = (index: number) => {
  if (index === metronome.beat.value) {
    return LIGHTS.now;
  }
  return index === 0 ? LIGHTS.accent : LIGHTS.other;
};
const TOGGLE = {
  true: { variant: 'default', label: 'metronome-ui.stop' },
  false: { variant: 'primary', label: 'metronome-ui.start' },
} as const;
const toggle = computed(() => TOGGLE[`${metronome.playing.value}`]);
</script>

<template>
  <section>
    <TwPageHeader :title="t('metronome-ui.page.title')" :subtitle="t('metronome-ui.page.subtitle')" />
    <div class="mx-auto max-w-md space-y-6">
      <TwCard class="p-6 text-center">
        <MetronomePendulum :position="metronome.position" :playing="metronome.playing.value" :bpm="metronome.bpm.value" />
        <div class="flex items-center justify-center gap-4">
          <TwIconButton :label="t('metronome-ui.slower')" @click="metronome.setBpm(metronome.bpm.value - 1)">−</TwIconButton>
          <p class="font-display text-7xl font-semibold tabular-nums" data-testid="metronome-bpm">{{ metronome.bpm.value }}</p>
          <TwIconButton :label="t('metronome-ui.faster')" @click="metronome.setBpm(metronome.bpm.value + 1)">+</TwIconButton>
        </div>
        <p class="text-sm opacity-70">
          {{ t('metronome-ui.unit') }}
          <TwInfoTip :title="t('metronome-ui.terms.bpm.title')" :text="t('metronome-ui.terms.bpm.text')" />
        </p>
        <TwRange v-model="tempo" :min="BPM_RANGE.min" :max="BPM_RANGE.max" :label="t('metronome-ui.tempo')" class="mt-4" />

        <div class="mt-6 flex justify-center gap-3" aria-hidden="true" data-testid="metronome-lights">
          <span
            v-for="i in metronome.beatsPerBar.value"
            :key="i"
            class="grid size-10 place-items-center rounded-full font-display text-lg font-semibold tabular-nums transition-all duration-75"
            :class="lightOf(i - 1)"
            :data-on="i - 1 === metronome.beat.value"
            >{{ i }}</span
          >
        </div>
      </TwCard>

      <div v-if="pro" class="flex flex-wrap items-center justify-center gap-3" data-testid="metronome-pro">
        <TwSegmentedControl
          v-model="beats"
          :options="beatOptions"
          :label="t('metronome-ui.beatsPerBar')"
          test-id-prefix="metronome-beats"
        />
        <TwButton variant="outline" data-testid="metronome-tap" data-tour="metronome-tap" @click="metronome.tap()">{{
          t('metronome-ui.tap')
        }}</TwButton>
        <TwToggle v-model="metronome.sound.value" :label="t('metronome-ui.sound')" data-testid="metronome-sound" />
      </div>

      <TwButton
        size="lg"
        block
        :variant="toggle.variant"
        data-testid="metronome-toggle"
        data-tour="metronome-toggle"
        @click="metronome.toggle()"
      >
        {{ t(toggle.label) }}
      </TwButton>
    </div>
  </section>
</template>
