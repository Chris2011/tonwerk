<script setup lang="ts">
import { computed, shallowReactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { COMP_FADE_MS, timelineOf, type PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader, TwRange } from '@/shared/ui';
import TakeLane from './TakeLane.vue';

/** The takes of a track: each as its waveform, what plays marked – choose another, swipe a part of one, listen, remove. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const audio = ctx.services.get('audio');
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');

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
/** Seconds of the song as a box of the lane, 0 to 1. */
const box = (start: number, length: number) => ({
  left: (start - span.value.start) / span.value.length,
  width: length / span.value.length,
});
const seconds = (tick: number) => timeline.value.ms(tick) / 1000;
const lanes = computed(() =>
  takes.value.map((take) => ({
    take,
    plays: take.id === track.value?.activeTake,
    clips: take.clips.map((c) => ({
      id: c.id,
      box: box(seconds(c.startTick), c.lengthSamples / (rates.get(c.sourceId) ?? 48_000)),
      peaks: peaks.get(c.sourceId),
      offset: c.offsetSamples,
      length: c.lengthSamples,
    })),
    parts: (track.value?.comp ?? [])
      .filter((part) => part.takeId === take.id)
      .map((part) => box(seconds(part.startTick), seconds(part.endTick) - seconds(part.startTick))),
  })),
);
/** A swipe over a take: that time of the song plays from it. */
const pick = (takeId: string, from: number, to: number) => {
  const tick = (at: number) => Math.max(0, Math.round(timeline.value.tick((span.value.start + at * span.value.length) * 1000)));
  return run('takes.comp', { trackId: track.value!.id, takeId, startTick: tick(from), endTick: tick(to) });
};
const fade = computed({
  get: () => track.value?.compFadeMs ?? COMP_FADE_MS,
  set: (fadeMs: number) => void run('takes.fade', { trackId: track.value!.id, fadeMs }),
});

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
    <label v-if="pro && takes.length > 1" class="flex max-w-sm items-center gap-3 text-sm">
      <span class="shrink-0">{{ t('takes.fade', { ms: fade }) }}</span>
      <TwRange v-model="fade" :min="0" :max="200" :step="5" :label="t('takes.fade', { ms: fade })" data-testid="take-fade" />
    </label>
    <ul class="space-y-2">
      <TwCard
        v-for="{ take, plays, clips, parts } in lanes"
        :key="take.id"
        as="li"
        :class="{ 'border-primary': plays || parts.length }"
        data-testid="take"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-semibold">{{ take.name }}</span>
          <span v-if="plays" class="text-sm text-primary" data-testid="take-active">{{ t('takes.playing') }}</span>
          <span v-else-if="parts.length" class="text-sm text-primary" data-testid="take-in-parts">{{ t('takes.playingParts') }}</span>
          <div class="ms-auto flex gap-2">
            <TwButton size="sm" variant="outline" data-testid="take-listen" @click="listen(take.id)">▶ {{ t('takes.listen') }}</TwButton>
            <TwButton
              size="sm"
              variant="primary"
              :disabled="plays"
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
        <TakeLane :clips="clips" :parts="parts" @pick="(from, to) => pick(take.id, from, to)" />
      </TwCard>
    </ul>
  </section>
</template>
