<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwIconButton, TwInfoTip, TwPageHeader, TwRange, TwSegmentedControl } from '@/shared/ui';
import { BEATS, BPM_RANGE, type MetronomeController } from './metronomeController';

/** Metronome: tempo, beats per bar, a light per beat and start/stop. Everything goes through the controller. */
const { metronome } = defineProps<{ metronome: MetronomeController }>();
const { t } = useI18n();

const tempo = computed({ get: () => metronome.bpm.value, set: (v: number) => metronome.setBpm(v) });
const beatOptions = computed(() => BEATS.map((n) => ({ value: String(n), label: String(n) })));
const beats = computed({
  get: () => String(metronome.beatsPerBar.value),
  set: (v: string) => metronome.setBeatsPerBar(Number(v)),
});
/** One light per beat; the first is the accent. */
const LIGHTS = { now: 'bg-primary scale-110', accent: 'bg-base-300 ring-2 ring-primary/50', other: 'bg-base-300' } as const;
const lightOf = (index: number) => {
  if (index === metronome.beat.value) {
    return LIGHTS.now;
  }
  return index === 0 ? LIGHTS.accent : LIGHTS.other;
};
</script>

<template>
  <section>
    <TwPageHeader :title="t('metronome-ui.page.title')" :subtitle="t('metronome-ui.page.subtitle')" />
    <div class="mx-auto max-w-md space-y-6">
      <TwCard class="p-6 text-center">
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
            class="size-6 rounded-full transition-all duration-75"
            :class="lightOf(i - 1)"
            :data-on="i - 1 === metronome.beat.value"
          />
        </div>
      </TwCard>

      <div class="flex flex-wrap items-center justify-center gap-3">
        <TwSegmentedControl
          v-model="beats"
          :options="beatOptions"
          :label="t('metronome-ui.beatsPerBar')"
          test-id-prefix="metronome-beats"
        />
        <TwButton variant="outline" data-testid="metronome-tap" @click="metronome.tap()">{{ t('metronome-ui.tap') }}</TwButton>
      </div>

      <TwButton
        size="lg"
        block
        :variant="metronome.playing.value ? 'default' : 'primary'"
        data-testid="metronome-toggle"
        @click="metronome.toggle()"
      >
        {{ metronome.playing.value ? t('metronome-ui.stop') : t('metronome-ui.start') }}
      </TwButton>
    </div>
  </section>
</template>
