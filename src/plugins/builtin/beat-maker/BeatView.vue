<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, nextTick, onUnmounted, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { type PluginContext } from '@/plugin-api';
import { TwButton, TwIconButton, TwPageHeader, TwRange, TwSegmentedControl, TwSelect } from '@/shared/ui';
import BeatGrid from './BeatGrid.vue';
import BeatSong from './BeatSong.vue';
import { beatsOf, nameOf } from './song';
import {
  BEATS,
  noteAt,
  notesOf,
  ROWS,
  STEP,
  STROKES,
  swingOf,
  tapStep,
  withLength,
  withSwing,
  type DrumNote,
  type Row,
  type Stroke,
} from './steps';

/** One beat: its steps in the grid, played over and over while they are tapped. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const clipId = computed(() => String(route.params.clipId));
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');

const project = computed(() => ctx.project.get());
const found = computed(() => {
  for (const track of project.value.tracks) {
    const clip = track.kind === 'instrument' ? track.clips.find((c) => c.id === clipId.value) : undefined;
    if (clip) {
      return { track, clip, clips: track.kind === 'instrument' ? track.clips : [] };
    }
  }
  return undefined;
});
const notes = computed<DrumNote[]>(() => found.value?.clip.notes.map((n) => ({ ...n })) ?? []);
/** Every drum in pro mode; in simple mode the basic ones, and those that play. */
const rows = computed(() =>
  ROWS.filter((row) => pro.value || row.basic || notes.value.some((n) => (row.pitches as readonly number[]).includes(n.pitch))),
);

// how long: one or two bars to tap in, a longer clip (an imported song) two bars at a time
const BAR = 16;
const steps = computed(() => Math.max(1, Math.ceil((found.value?.clip.lengthTicks ?? 0) / STEP)));
const page = shallowRef(0);
const pages = computed(() => Math.ceil(steps.value / (BAR * 2)));
const from = computed(() => Math.min(page.value, pages.value - 1) * BAR * 2);
const lengths = computed(() => [1, 2].map((n) => ({ value: String(n), label: t('beat-maker.bars', { n }, n) })));
const length = computed({
  get: () => String(steps.value / BAR),
  set: (bars) => save(withLength(notes.value, steps.value, Number(bars) * BAR), Number(bars) * BAR * STEP),
});

async function run(id: string, params?: unknown): Promise<void> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const save = (next: DrumNote[], lengthTicks = found.value?.clip.lengthTicks) =>
  run('beat-maker.change', { clipId: clipId.value, notes: next, lengthTicks });

/** The beats of the track, when it has more than one: each by a clip that plays it. */
const others = computed(() => {
  const all = found.value ? beatsOf(found.value.clips) : [];
  return all.length > 1 ? all.map((b) => ({ value: nameOf(b), label: nameOf(b) })) : [];
});
const shown = computed<string>({
  get: () => (found.value ? nameOf(found.value.clip) : ''),
  set: (name) => open(beatsOf(found.value!.clips).find((b) => nameOf(b) === name)!.id),
});
function open(id: string): void {
  page.value = 0;
  ctx.ui.navigate(`/beat-maker/${encodeURIComponent(id)}`);
}

/** A hit right now, to hear what a tap sets. */
function hear(row: Row, velocity: number = STROKES.normal): void {
  if (found.value && !song.playing) {
    ctx.services.get('player').hold(found.value.track.id, row.pitches[0], velocity)();
  }
}
const stroke = shallowRef<Stroke>('normal');
const strokes = computed(() => (Object.keys(STROKES) as Stroke[]).map((value) => ({ value, label: t(`beat-maker.strokes.${value}`) })));
function tap(row: Row, step: number): void {
  // in simple mode a step is on or off, however hard it plays
  const there = noteAt(notes.value, row, step);
  const next =
    there && !pro.value
      ? notes.value.filter((n) => n.tick !== there.tick || n.pitch !== there.pitch)
      : tapStep(notes.value, row, step, stroke.value, swing.value);
  if (next.length >= notes.value.length) {
    hear(row, STROKES[pro.value ? stroke.value : 'normal']);
  }
  void save(next);
}

const swing = computed(() => swingOf(notes.value));
const turned = shallowRef<number>();
/** Turned while dragged, kept at its end: one step to undo. */
const swinging = computed({ get: () => turned.value ?? swing.value, set: (value) => (turned.value = value) });
async function keepSwing(): Promise<void> {
  if (turned.value !== undefined) {
    await save(withSwing(notes.value, turned.value));
    turned.value = undefined;
  }
}

const picked = shallowRef('');
const beats = computed(() => [
  { value: '', label: t('beat-maker.template') },
  ...BEATS.map((b) => ({ value: b.id as string, label: t(`beat-maker.beats.${b.id}.name`) })),
]);
function take(id: string): void {
  const beat = BEATS.find((b) => b.id === id);
  if (beat) {
    void save(withLength(notesOf(beat), BAR, steps.value));
  }
  // after the select showed the choice, else it would stay there
  void nextTick(() => (picked.value = ''));
}

/** A song with changes of tempo keeps them: those are edited in the studio. */
const bpm = computed(() => (project.value.tempoMap.length === 1 ? project.value.tempoMap[0]!.bpm : undefined));
const faster = (by: number) => run('project.setTempo', { bpm: Math.max(20, Math.min(400, Math.round(bpm.value! + by))) });

// the beat plays over and over here; the loop of the song comes back when this page is left
const song = ctx.services.get('audio').song;
const before = song.loop;
const playing = shallowRef(false);
const now = shallowRef<number>();
useRafFn(() => {
  playing.value = song.playing;
  now.value = song.playing && found.value ? Math.floor((song.positionTick - found.value.clip.startTick) / STEP) : undefined;
});
async function play(): Promise<void> {
  if (song.playing || !found.value) {
    await run('song.stop');
    return;
  }
  loop();
  song.seek(song.secondsAt(found.value.clip.startTick + from.value * STEP));
  await run('song.play');
}
function loop(): void {
  const { startTick, lengthTicks } = found.value!.clip;
  song.setLoop({ startTick, endTick: startTick + lengthTicks });
}
// longer or shorter while it plays: the loop with it
watch([steps, clipId], () => song.playing && found.value && loop());
onUnmounted(() => {
  song.stop();
  song.setLoop(before);
});
const canRoll = ctx.commands.list().some((c) => c.id === 'piano-roll.open');
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="beat">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('beat-maker.back') }}</TwButton>
    <TwPageHeader :title="t('beat-maker.title', { title: project.title })" :subtitle="t('beat-maker.subtitle')" />
    <p v-if="!found" class="opacity-70">{{ t('beat-maker.gone') }}</p>
    <template v-else>
      <div class="flex flex-wrap items-center gap-3">
        <TwButton :variant="playing ? 'default' : 'primary'" data-testid="beat-play" @click="play">{{
          playing ? `■ ${t('beat-maker.stop')}` : `▶ ${t('beat-maker.play')}`
        }}</TwButton>
        <div v-if="bpm" class="flex items-center gap-1">
          <TwIconButton size="sm" :label="t('beat-maker.slower')" data-testid="beat-slower" @click="faster(-2)">−</TwIconButton>
          <span class="min-w-20 text-center tabular-nums" data-testid="beat-bpm">{{ t('beat-maker.bpm', { n: Math.round(bpm) }) }}</span>
          <TwIconButton size="sm" :label="t('beat-maker.faster')" data-testid="beat-faster" @click="faster(2)">＋</TwIconButton>
        </div>
        <TwSelect
          v-model="picked"
          size="sm"
          :options="beats"
          :label="t('beat-maker.template')"
          data-testid="beat-template"
          @update:model-value="take"
        />
        <TwButton size="sm" variant="ghost" data-testid="beat-undo" @click="run('edit.undo')">↶ {{ t('beat-maker.undo') }}</TwButton>
      </div>
      <div class="flex flex-wrap items-center gap-4">
        <TwSegmentedControl
          v-if="others.length"
          v-model="shown"
          :options="others"
          :label="t('beat-maker.song.which')"
          test-id-prefix="beat-show"
        />
        <TwSegmentedControl
          v-if="steps === BAR || steps === BAR * 2"
          v-model="length"
          :options="lengths"
          :label="t('beat-maker.length')"
          test-id-prefix="beat-length"
        />
        <div v-if="pages > 1" class="flex items-center gap-1">
          <TwIconButton size="sm" :label="t('beat-maker.earlier')" :disabled="from === 0" @click="page--">‹</TwIconButton>
          <span class="text-sm tabular-nums">{{ t('beat-maker.page', { n: from / (BAR * 2) + 1, of: pages }) }}</span>
          <TwIconButton size="sm" :label="t('beat-maker.later')" :disabled="from / (BAR * 2) >= pages - 1" @click="page++">›</TwIconButton>
        </div>
        <template v-if="pro">
          <TwSegmentedControl v-model="stroke" :options="strokes" :label="t('beat-maker.stroke')" test-id-prefix="beat-stroke" />
          <label class="flex w-56 items-center gap-2 text-sm">
            <span class="shrink-0">{{ t('beat-maker.swing', { n: swinging }) }}</span>
            <TwRange
              v-model="swinging"
              :min="0"
              :max="100"
              :step="5"
              :label="t('beat-maker.swing', { n: swinging })"
              data-testid="beat-swing"
              @change="keepSwing"
            />
          </label>
          <TwButton v-if="canRoll" size="sm" variant="ghost" data-testid="beat-roll" @click="run('piano-roll.open', { clipId })">{{
            t('beat-maker.roll')
          }}</TwButton>
        </template>
      </div>
      <BeatGrid :rows="rows" :notes="notes" :from="from" :count="Math.min(BAR * 2, steps - from)" :playing="now" @tap="tap" @hear="hear" />
      <p class="text-sm opacity-70">{{ t('beat-maker.hint') }}</p>
      <BeatSong v-if="steps <= BAR * 2" :ctx="ctx" :clip-id="clipId" :clips="found.clips" :pro="pro" @open="open" />
    </template>
  </section>
</template>
