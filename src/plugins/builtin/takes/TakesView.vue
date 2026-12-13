<script setup lang="ts">
import { computed, shallowReactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { FRAMES_PER_PEAK, timelineOf, type PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader, TwWaveform } from '@/shared/ui';

/** The takes of a track: each as its waveform, the one that plays marked – choose another, listen, remove. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const audio = ctx.services.get('audio');

const track = computed(() => {
  const found = ctx.project.get().tracks.find((tr) => tr.id === route.params.trackId);
  return found?.kind === 'audio' ? found : undefined;
});
const takes = computed(() => track.value?.takes ?? []);
const timeline = computed(() => timelineOf(ctx.project.get()));
/** Where the takes lie in the song (seconds): the time across every lane. */
const span = computed(() => {
  const clips = takes.value.flatMap((take) => take.clips);
  const start = Math.min(...clips.map((c) => timeline.value.ms(c.startTick) / 1000));
  const end = Math.max(...clips.map((c) => timeline.value.ms(c.startTick) / 1000 + c.lengthSamples / (rates.get(c.sourceId) ?? 48_000)));
  return { start, length: Math.max(0.1, end - start) };
});

// the waveforms, read once a source
const peaks = shallowReactive(new Map<string, Int16Array>());
const rates = shallowReactive(new Map<string, number>());
for (const id of new Set(takes.value.flatMap((take) => take.clips.map((c) => c.sourceId)))) {
  void audio.store
    .info(id)
    .then(({ sampleRate }) => rates.set(id, sampleRate))
    .catch(() => {});
  void audio.store
    .peaks(id)
    .then((p) => peaks.set(id, p))
    .catch(() => {});
}
const place = (clip: { startTick: number; lengthSamples: number; sourceId: string }) => {
  const start = timeline.value.ms(clip.startTick) / 1000 - span.value.start;
  const length = clip.lengthSamples / (rates.get(clip.sourceId) ?? 48_000);
  return { left: `${(start / span.value.length) * 100}%`, width: `${(length / span.value.length) * 100}%` };
};

async function run(id: string, params: unknown): Promise<void> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
/** A take chosen and heard from where it begins. */
async function listen(takeId: string): Promise<void> {
  await run('takes.choose', { trackId: track.value!.id, takeId });
  audio.song.seek(span.value.start);
  await run('song.play', {});
}
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="takes">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('takes.back') }}</TwButton>
    <TwPageHeader :title="t('takes.title', { name: track?.name ?? '' })" :subtitle="t('takes.subtitle')" />
    <p v-if="!takes.length" class="opacity-70">{{ t('takes.none') }}</p>
    <ul class="space-y-2">
      <TwCard v-for="take in takes" :key="take.id" as="li" :class="{ 'border-primary': take.id === track?.activeTake }" data-testid="take">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-semibold">{{ take.name }}</span>
          <span v-if="take.id === track?.activeTake" class="text-sm text-primary" data-testid="take-active">{{ t('takes.playing') }}</span>
          <div class="ms-auto flex gap-2">
            <TwButton size="sm" variant="outline" data-testid="take-listen" @click="listen(take.id)">▶ {{ t('takes.listen') }}</TwButton>
            <TwButton
              size="sm"
              variant="primary"
              :disabled="take.id === track?.activeTake"
              data-testid="take-choose"
              @click="run('takes.choose', { trackId: track!.id, takeId: take.id })"
              >{{ t('takes.choose') }}</TwButton
            >
            <TwButton
              size="sm"
              variant="ghost"
              data-testid="take-remove"
              @click="run('takes.remove', { trackId: track!.id, takeId: take.id })"
              >{{ t('takes.remove') }}</TwButton
            >
          </div>
        </div>
        <div class="relative h-14 overflow-hidden rounded-md bg-base-200 text-primary" aria-hidden="true">
          <div v-for="clip in take.clips" :key="clip.id" class="absolute inset-y-1" :style="place(clip)">
            <TwWaveform
              v-if="peaks.get(clip.sourceId)"
              :peaks="peaks.get(clip.sourceId)!"
              :offset="clip.offsetSamples"
              :length="clip.lengthSamples"
              :frames-per-peak="FRAMES_PER_PEAK"
            />
          </div>
        </div>
      </TwCard>
    </ul>
  </section>
</template>
