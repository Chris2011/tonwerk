<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { AppError, persisted, type PluginContext, type Project } from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwSegmentedControl, TwSelect } from '@/shared/ui';
import type { AdapterSession, createAdapters, PitchPoint, PlayedInput } from './adapters';
import { useBacking } from './backing';
import type { Difficulty, MatchOptions } from './engine/match';
import type { RunSummary } from './engine/score';
import { laneOf, targetsOf, type Target } from './engine/targets';
import { arrange, ORIGINAL, type Level } from './engine/arrangement';
import { timelineOf } from './engine/timeline';
import FallingNotes from './FallingNotes.vue';
import DrumLanes from './DrumLanes.vue';
import MelodyLane, { type SungPoint } from './MelodyLane.vue';
import TabScroll from './TabScroll.vue';
import NoteHighway from './NoteHighway.vue';
import { checkedPractice, DEFAULT_PRACTICE, practiseBars, type Practice } from './practice';
import PracticeTools from './PracticeTools.vue';
import RunResult from './RunResult.vue';
import HitFeedback from './HitFeedback.vue';
import ScoreSheet from './ScoreSheet.vue';
import { backingClock, createRun, pageClock, type Run, type SongClock, waitingClock } from './session';
import TrackRoles, { type Role } from './TrackRoles.vue';
import { VIEWS, type View } from './views';

/**
 * Play along with one track of a song (ADR-005): pick the track and how you play it, the notes fall, every one is
 * judged as you play, and a run ends with its score. The other tracks play along as the backing (heard or muted);
 * the song clock follows it – or runs on the page clock while it cannot play.
 */
const { ctx, adapters, view } = defineProps<{
  ctx: PluginContext;
  adapters: ReturnType<typeof createAdapters>;
  /** Falling notes or the score; kept. */
  view: ShallowRef<View>;
}>();
const { t } = useI18n();
const route = useRoute();
const library = ctx.services.get('library');
const theory = ctx.services.get('theory');

const song = computed(() => library.songs().find((s) => s.id === route.params.id));
const project = shallowRef<Project>();
const failed = shallowRef(false);
const backing = useBacking(ctx);
const noBacking = shallowRef(false);
/** Said under the tracks: loading, without a backing, or nothing (its room is kept, so nothing jumps). */
const backingNote = computed(() => (backing.ready.value ? 'ready' : noBacking.value ? 'off' : 'loading'));
const NOTE_LOOKS = { ready: 'invisible', off: '', loading: '' } as const;
const score = useTemplateRef<InstanceType<typeof ScoreSheet>>('score');
watch(
  song,
  async (s) => {
    const file = s && (await library.file(s.id));
    if (!file) {
      return;
    }
    project.value = await ctx.services
      .get('formats')
      .read(file)
      .catch(() => ((failed.value = true), undefined));
    await nextTick();
    const where = { sheet: score.value?.sheet, scroller: score.value?.scroller };
    if (project.value && where.sheet && where.scroller) {
      // without it the run still works, on the page clock
      await backing
        .load({ sheet: where.sheet, scroller: where.scroller }, file, project.value, trackId.value)
        .catch(() => (noBacking.value = true));
    }
  },
  { immediate: true },
);
onBeforeUnmount(backing.destroy);

/** The tracks that can be played: a lane, notes, and an adapter for the lane. */
const tracks = computed(() =>
  (project.value?.tracks ?? []).flatMap((track) => {
    const lane = laneOf(track);
    return lane && adapters.forLane(lane).length ? [{ value: track.id, label: track.name, lane }] : [];
  }),
);
const trackId = shallowRef('');
watch(tracks, (all) => (trackId.value = all[0]?.value ?? ''), { immediate: true });
/** What every other track does in the backing; the played one is always muted. */
const roles = shallowRef<Record<string, Role>>({});
watch(trackId, (id) => backing.show(id));
/** The notes – falling ones, or the highway for strings –, the tab for strings, the score (it needs the backing). */
const views = computed(() =>
  VIEWS.filter((v) => (v !== 'tab' || strings.value) && (v !== 'score' || backing.ready.value)).map((v) => ({
    value: v,
    label: t(`play-along.page.views.${v === 'falling' ? coming.value : v}`),
  })),
);
/** What the notes coming towards the line are called for the lane. */
const coming = computed(() =>
  strings.value ? 'highway' : drums.value ? 'drums' : voice.value ? 'sing' : melody.value ? 'melody' : 'falling',
);
const shown = computed<View>(() => (views.value.some((v) => v.value === view.value) ? view.value : 'falling'));
watch([roles, trackId], () =>
  backing.mute(new Set([trackId.value, ...Object.keys(roles.value).filter((id) => roles.value[id] === 'muted')])),
);
const lane = computed(() => tracks.value.find((tr) => tr.value === trackId.value)?.lane ?? '');
/** Stringed lanes get the note highway: the strings of the tab track, else the standard tuning of the lane. */
const strings = computed(() => {
  if (lane.value !== 'guitar' && lane.value !== 'bass') {
    return undefined;
  }
  const track = project.value?.tracks.find((tr) => tr.id === trackId.value);
  const tuning = track?.kind === 'tab' ? track.tuning : (theory.tuningsOf(lane.value === 'bass' ? 'bass-4' : 'guitar-6')[0]?.strings ?? []);
  return { tuning, names: tuning.map((midi) => theory.noteName(midi).replace(/-?\d+$/, '')) };
});
/** A drum part gets drum lanes. */
const drums = computed(() => lane.value === 'drums');
/** Lanes of keys: the falling notes, over a keyboard. */
const KEYS = ['piano', 'organ', 'synth'];
/** A sung part gets its melody as a line to sing on, with the words of its track in song time. */
const voice = computed(() => lane.value === 'voice');
/** Other parts of one voice (wind, strings) get that line too. */
const melody = computed(() => !strings.value && !drums.value && !KEYS.includes(lane.value));
const lyrics = computed(() => {
  const track = project.value?.tracks.find((tr) => tr.id === trackId.value);
  if (!project.value || track?.kind !== 'instrument') {
    return [];
  }
  const timeline = timelineOf(project.value);
  return (track.lyrics ?? []).map((l) => ({ ...l, time: timeline.ms(l.tick) }));
});
/** What the player sang lately, in song time: the pitch line. */
const sung = shallowRef<SungPoint[]>([]);
/** How long the pitch line reaches back, ms of song time. */
const SUNG_MS = 4000;
/** The played part at the chosen arrangement level. */
const targets = computed(() =>
  project.value && trackId.value ? arrange(targetsOf(project.value, trackId.value), practice.value.level) : [],
);

const inputs = computed(() => adapters.forLane(lane.value).map((a) => ({ value: a.id, label: t(a.title) })));
const adapterId = shallowRef('');
watch(inputs, (all) => (adapterId.value = all.find((a) => a.value === adapterId.value)?.value ?? all[0]?.value ?? ''), {
  immediate: true,
});
const adapter = computed(() => adapters.list.find((a) => a.id === adapterId.value));

const difficulty = shallowRef<Difficulty>('medium');
const difficulties = computed(() => (['easy', 'medium', 'hard'] as const).map((d) => ({ value: d, label: t(`play-along.page.${d}`) })));
// shortcut: read for the song the view opened with; fine while a new song always means a new view (from the library)
const practice = persisted<Practice>(ctx.storage, `practice:${String(route.params.id)}`, DEFAULT_PRACTICE, checkedPractice);
const bars = computed(() => (targets.value.at(-1)?.bar ?? 0) + 1);
/** alphaTab counts in one bar at the tempo of the bar it starts in: as long as that bar (song time). */
function countInMs(bar: number): number {
  if (!project.value) {
    return 0;
  }
  const timeline = timelineOf(project.value);
  return timeline.ms(timeline.barStart(bar + 1)) - timeline.ms(timeline.barStart(bar));
}
/** The looped bars in song time, or undefined without a loop. */
const section = computed(() => {
  const { on, from, to } = practice.value.loop;
  if (!on || !project.value) {
    return undefined;
  }
  const timeline = timelineOf(project.value);
  const last = Math.min(to, bars.value - 1);
  return { from, to: last, start: timeline.ms(timeline.barStart(from)), end: timeline.ms(timeline.barStart(last + 1)) };
});

/** The keys shown: the track's range, whole octaves, at least two. */
const range = computed(() => {
  const pitches = targets.value.flatMap((tg) => (tg.kind === 'note' ? [tg.pitch] : tg.kind === 'chord' ? tg.pitches : []));
  const low = Math.floor(Math.min(60, ...pitches) / 12) * 12;
  const high = Math.max(low + 23, Math.ceil((Math.max(...pitches, 60) + 1) / 12) * 12 - 1);
  return { from: low, to: high };
});

/** Notes come in from the top for this long before the first one is due. */
const LEAD_MS = 1500;
const run = shallowRef<Run>();
const running = shallowRef(false);
const now = shallowRef(-LEAD_MS);
const summary = shallowRef<RunSummary>();
/** Loop passes done in this run. */
const passes = shallowRef(0);
let session: AdapterSession | undefined;
let clock: SongClock = pageClock(-LEAD_MS);
/** The run asks this one, so a loop can swap the clock under it. */
const songClock: SongClock = { songTime: (page) => clock.songTime(page) };
/** What a run (or each loop pass) is made of; set at the start. */
let pass: { targets: Target[]; options: MatchOptions; loop?: { start: number; end: number } } | undefined;
/** The backing's clock while it plays this run; it starts the backing once the lead-in is over. */
let follow: ReturnType<typeof backingClock> | undefined;
let backingStarted = false;
const report = (input: PlayedInput) => running.value && run.value?.input(input);
function trace({ time, pitch }: PitchPoint): void {
  const at = clock.songTime(time);
  sung.value = [...sung.value.filter((p) => p.time > at - SUNG_MS), { time: at, pitch }];
}
/** The song clock without the backing from song time `at`: the page clock, or – in the wait mode – one that waits for each note. */
const ownClock = (at: number) =>
  practice.value.wait ? waitingClock(at, practice.value.speed, () => run.value?.waitingFor()) : pageClock(at, practice.value.speed);

const frames = useRafFn(
  () => {
    const page = performance.now();
    if (follow && !backingStarted && follow.due(page)) {
      backingStarted = true;
      backing.play(follow.sync, { ...practice.value, bars: section.value });
    }
    const before = now.value;
    now.value = clock.songTime(page);
    const loop = pass?.loop;
    if (!running.value || !run.value || !pass) {
      return;
    }
    const over = run.value.tick(page);
    if (!loop) {
      if (over) {
        summary.value = run.value.summary();
        stop();
      }
      return;
    }
    // the backing loops by itself (its time jumps back); the page clock is put back here
    if (!follow && now.value >= loop.end) {
      const again = ownClock(loop.start);
      again.start(page);
      clock = again;
      now.value = loop.start;
    }
    if (now.value < before - (loop.end - loop.start) / 2) {
      summary.value = run.value.finish();
      passes.value++;
      run.value = createRun(pass.targets, pass.options, songClock);
    }
  },
  { immediate: false },
);

async function start(): Promise<void> {
  summary.value = undefined;
  sung.value = [];
  try {
    session = await adapter.value!.start(report, trace);
  } catch (error) {
    const known = error instanceof AppError ? error : undefined;
    ctx.ui.toast({
      kind: 'error',
      text: known ? `errors.${known.code}` : 'errors.unknown',
      params: known?.params ?? { detail: String(error) },
    });
    return;
  }
  const rate = practice.value.speed;
  const loop = section.value;
  const from = loop?.start ?? 0;
  // the wait mode stops the song at every note: the backing could not follow, so it stays silent
  const withBacking = backing.ready.value && !practice.value.wait;
  const countIn = withBacking && practice.value.countIn ? countInMs(loop?.from ?? 0) : 0;
  follow = withBacking ? backingClock(Math.max(LEAD_MS, countIn), rate, from, countIn) : undefined;
  backingStarted = false;
  const own = follow ?? ownClock(from - LEAD_MS);
  clock = own;
  pass = {
    targets: loop ? targets.value.filter((tg) => tg.bar >= loop.from && tg.bar <= loop.to) : targets.value,
    options: {
      difficulty: difficulty.value,
      rate,
      anyOctave: adapter.value?.anyOctaveOn?.includes(difficulty.value),
      anyDrum: adapter.value?.anyDrumOn?.includes(difficulty.value),
    },
    loop,
  };
  passes.value = 0;
  run.value = createRun(pass.targets, pass.options, songClock);
  own.start(performance.now());
  // from here, not from where the last run stopped (a jump back would count as a loop pass)
  now.value = own.songTime(performance.now());
  running.value = true;
  frames.resume();
}
/** "Practise these bars": the worst bar and the next in a loop, slower; the next start plays them. */
function practise(bar: number): void {
  practice.value = practiseBars(practice.value, bar, bars.value);
  summary.value = undefined;
}
/** After a good run: the next arrangement level; the next start plays it. */
function levelUp(): void {
  practice.value = { ...practice.value, level: Math.min(ORIGINAL, practice.value.level + 1) as Level };
  summary.value = undefined;
}
function stop(): void {
  frames.pause();
  session?.stop();
  session = undefined;
  backing.stop();
  running.value = false;
}
onBeforeUnmount(stop);
</script>

<template>
  <section data-testid="play-along">
    <TwButton size="sm" variant="ghost" class="mb-2" to="/library">← {{ t('play-along.page.library') }}</TwButton>
    <TwPageHeader :title="song?.title ?? t('play-along.name')" :subtitle="t('play-along.page.subtitle')" />
    <TwAlert v-if="!song || failed" tone="error">{{ t('play-along.page.missing') }}</TwAlert>
    <TwAlert v-else-if="project && !tracks.length" tone="info">{{ t('play-along.page.noTracks') }}</TwAlert>
    <template v-else-if="project">
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <fieldset class="contents" :disabled="running">
          <TwSelect v-model="trackId" :options="tracks" :label="t('play-along.page.track')" data-testid="play-along-track" />
          <TwSelect v-model="adapterId" :options="inputs" :label="t('play-along.page.input')" data-testid="play-along-input" />
          <TwSegmentedControl v-model="difficulty" :options="difficulties" :label="t('play-along.page.difficulty')" />
          <PracticeTools v-model="practice" :bars="bars" :clicks="backing.ready.value" />
        </fieldset>
        <TwSegmentedControl
          :model-value="shown"
          :options="views"
          :label="t('play-along.page.view')"
          test-id-prefix="play-along-view"
          @update:model-value="view.value = $event"
        />
        <TwButton v-if="!running" variant="primary" data-testid="play-along-start" @click="start"
          >▶ {{ t('play-along.page.start') }}</TwButton
        >
        <TwButton v-else data-testid="play-along-stop" @click="stop">■ {{ t('play-along.page.stop') }}</TwButton>
      </div>
      <TrackRoles
        v-model="roles"
        :tracks="project.tracks.map((tr) => ({ id: tr.id, name: tr.name }))"
        :played="trackId"
        class="mb-4 max-w-xl"
      />
      <p class="mb-2 text-sm opacity-70" :class="NOTE_LOOKS[backingNote]" :data-backing="backingNote" data-testid="play-along-backing">
        {{ t(`play-along.page.backing.${backingNote}`) }}
      </p>
      <HitFeedback :outcomes="run?.outcomes ?? new Map()" class="mb-2" />
      <NoteHighway
        v-if="strings"
        v-show="shown === 'falling'"
        :targets="targets"
        :outcomes="run?.outcomes ?? new Map()"
        :now="now"
        :tuning="strings.tuning"
        :names="strings.names"
      />
      <TabScroll
        v-if="strings"
        v-show="shown === 'tab'"
        :targets="targets"
        :outcomes="run?.outcomes ?? new Map()"
        :now="now"
        :tuning="strings.tuning"
        :names="strings.names"
      />
      <DrumLanes v-if="drums" v-show="shown === 'falling'" :targets="targets" :outcomes="run?.outcomes ?? new Map()" :now="now" />
      <MelodyLane
        v-if="melody"
        v-show="shown === 'falling'"
        :targets="targets"
        :outcomes="run?.outcomes ?? new Map()"
        :now="now"
        :lyrics="lyrics"
        :sung="sung"
      />
      <FallingNotes
        v-if="!strings && !drums && !melody"
        v-show="shown === 'falling'"
        :targets="targets"
        :outcomes="run?.outcomes ?? new Map()"
        :now="now"
        :from="range.from"
        :to="range.to"
      />
      <ScoreSheet ref="score" :shown="shown === 'score'" />
      <component
        :is="adapter.controls"
        v-if="running && adapter?.controls"
        :report="report"
        :from="range.from"
        :to="range.to"
        class="mt-1"
      />
      <p v-if="passes" class="mt-4 text-sm" data-testid="play-along-passes">{{ t('play-along.practice.passes', passes) }}</p>
      <RunResult v-if="summary" :summary="summary" :level="practice.level" class="mt-4" @practise="practise" @level-up="levelUp" />
    </template>
  </section>
</template>
