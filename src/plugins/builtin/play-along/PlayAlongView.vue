<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { AppError, persisted, type PluginContext, type Project } from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwSegmentedControl } from '@/shared/ui';
import type { GivenSong } from './index';
import type { AdapterSession, createAdapters, PitchPoint, PlayAdapter, PlayedInput } from './adapters';
import { useBacking } from './backing';
import type { Difficulty, MatchOptions } from './engine/match';
import type { RunSummary } from './engine/score';
import { laneOf, targetsOf, type Target } from './engine/targets';
import { arrange, ORIGINAL, type Level } from './engine/arrangement';
import { timelineOf } from './engine/timeline';
import type { SungPoint } from './MelodyLane.vue';
import PlayerLane from './PlayerLane.vue';
import PlayerSetup, { type Player } from './PlayerSetup.vue';
import { checkedPractice, DEFAULT_PRACTICE, practiseBars, type Practice } from './practice';
import PracticeTools from './PracticeTools.vue';
import RunResult from './RunResult.vue';
import ScoreSheet from './ScoreSheet.vue';
import { backingClock, createRun, pageClock, type Run, type SongClock, waitingClock } from './session';
import TrackRoles, { type Role } from './TrackRoles.vue';
import { VIEWS, type View } from './views';

/**
 * Play along with a song (ADR-005): pick the track and how you play it, the notes come, every one is judged as you
 * play, and a run ends with its score. The band mode adds players – each their track, input and source, their lane and
 * their score – on the one song clock. The other tracks play along as the backing (heard or muted); the song clock
 * follows it – or runs on the page clock while it cannot play.
 */
const { ctx, adapters, view, given } = defineProps<{
  ctx: PluginContext;
  adapters: ReturnType<typeof createAdapters>;
  /** Falling notes or the score; kept. */
  view: ShallowRef<View>;
  /** The song another plugin handed over (`playAlong.open`), if any. */
  given: ShallowRef<GivenSong | undefined>;
}>();
const { t } = useI18n();
const route = useRoute();
const library = ctx.services.get('library');

/** The song handed over for this page, if it is one. */
const handed = given.value?.id === route.params.id ? given.value : undefined;
const song = computed(() => handed ?? library.songs().find((s) => s.id === route.params.id));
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
    const file = !handed && s ? await library.file(s.id) : undefined;
    if (!handed && !file) {
      return;
    }
    project.value =
      handed?.project ??
      (await ctx.services
        .get('formats')
        .read(file!)
        .catch(() => ((failed.value = true), undefined)));
    await nextTick();
    const where = { sheet: score.value?.sheet, scroller: score.value?.scroller };
    if (project.value && where.sheet && where.scroller) {
      // without it the run still works, on the page clock
      await backing
        .load({ sheet: where.sheet, scroller: where.scroller }, file, project.value, players.value[0]?.trackId ?? '')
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
/** Who plays: one player, more in the band mode. */
const players = shallowRef<Player[]>([]);
watch(tracks, (all) => (players.value = all.length ? [{ trackId: all[0]!.value, adapterId: '', source: '' }] : []), { immediate: true });
const band = computed(() => players.value.length > 1);
const setPlayer = (index: number, player: Player) => (players.value = players.value.map((p, i) => (i === index ? player : p)));
/** A new player takes a track nobody plays yet, if there is one. */
function addPlayer(): void {
  const free = tracks.value.find((tr) => !players.value.some((p) => p.trackId === tr.value)) ?? tracks.value[0];
  players.value = [...players.value, { trackId: free?.value ?? '', adapterId: '', source: '' }];
}
const removePlayer = (index: number) => (players.value = players.value.filter((_, i) => i !== index));
/** MIDI devices to tell apart in the band mode (keys and e-drums each their own). */
const midiDevices = shallowRef<{ id: string; name: string }[]>([]);
watch(band, async (on) => {
  if (on && !midiDevices.value.length) {
    midiDevices.value = await ctx.services
      .get('input')
      .midi.connect()
      .catch(() => []);
  }
});

/** What every other track does in the backing; the played ones are always muted. */
const roles = shallowRef<Record<string, Role>>({});
const played = computed(() => players.value.map((p) => p.trackId));
watch(
  () => played.value[0],
  (id) => id && backing.show(id),
);
watch([roles, played], () =>
  backing.mute(new Set([...played.value, ...Object.keys(roles.value).filter((id) => roles.value[id] === 'muted')])),
);

/** Each player's part: track, lane, adapter and targets at the chosen arrangement level. */
const parts = computed(() =>
  players.value.flatMap((player) => {
    const track = tracks.value.find((tr) => tr.value === player.trackId);
    const adapter = adapters.list.find((a) => a.id === player.adapterId);
    if (!project.value || !track || !adapter) {
      return [];
    }
    return [
      {
        player,
        name: track.label,
        lane: track.lane,
        adapter,
        targets: arrange(targetsOf(project.value, track.value), practice.value.level),
      },
    ];
  }),
);
const lanes = computed(() => parts.value.map((part) => part.lane));
const STRINGS = ['guitar', 'bass'];
/** The notes coming (each lane its own way), the tab for strings, the score of the first part (it needs the backing). */
const views = computed(() =>
  VIEWS.filter((v) => (v !== 'tab' || lanes.value.some((l) => STRINGS.includes(l))) && (v !== 'score' || backing.ready.value)).map((v) => ({
    value: v,
    label: t(`play-along.page.views.${v === 'falling' ? coming.value : v}`),
  })),
);
/** What the notes coming towards the line are called: by the lane of one player, plainly for a band. */
const coming = computed(() => {
  const lane = band.value ? '' : (lanes.value[0] ?? '');
  const LANE_VIEW: Record<string, string> = { guitar: 'highway', bass: 'highway', drums: 'drums', voice: 'sing' };
  return LANE_VIEW[lane] ?? (lane && !['piano', 'organ', 'synth'].includes(lane) ? 'melody' : 'falling');
});
const shown = computed<View>(() => (views.value.some((v) => v.value === view.value) ? view.value : 'falling'));
/** What each player sang or played lately, in song time: their pitch line. */
const sung = shallowRef<SungPoint[][]>([]);
/** How long the pitch line reaches back, ms of song time. */
const SUNG_MS = 4000;

const difficulty = shallowRef<Difficulty>('medium');
const difficulties = computed(() => (['easy', 'medium', 'hard'] as const).map((d) => ({ value: d, label: t(`play-along.page.${d}`) })));
// shortcut: read for the song the view opened with; fine while a new song always means a new view (from the library)
const practice = persisted<Practice>(
  ctx.storage,
  `practice:${String(route.params.id)}`,
  { ...DEFAULT_PRACTICE, wait: handed?.wait ?? DEFAULT_PRACTICE.wait },
  checkedPractice,
);
const bars = computed(() => Math.max(0, ...parts.value.map((part) => part.targets.at(-1)?.bar ?? 0)) + 1);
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

/** Notes come in for this long before the first one is due. */
const LEAD_MS = 1500;
/** One run per player, in the order of the players. */
const runs = shallowRef<Run[]>([]);
const running = shallowRef(false);
const now = shallowRef(-LEAD_MS);
/** The players' scores of the last run (or loop pass). */
const summaries = shallowRef<{ name: string; summary: RunSummary }[]>([]);
/** Loop passes done in this run. */
const passes = shallowRef(0);
let sessions: AdapterSession[] = [];
let clock: SongClock = pageClock(-LEAD_MS);
/** The runs ask this one, so a loop can swap the clock under them. */
const songClock: SongClock = { songTime: (page) => clock.songTime(page) };
/** What a run (or each loop pass) is made of; set at the start. */
let pass: { parts: { name: string; targets: Target[]; adapter: PlayAdapter }[]; loop?: { start: number; end: number } } | undefined;
/** The backing's clock while it plays this run; it starts the backing once the lead-in is over. */
let follow: ReturnType<typeof backingClock> | undefined;
let backingStarted = false;
const reportFor = (index: number) => (input: PlayedInput) => running.value && runs.value[index]?.input(input);
const reports = computed(() => players.value.map((_, index) => reportFor(index)));
const traceFor =
  (index: number) =>
  ({ time, pitch }: PitchPoint): void => {
    const at = clock.songTime(time);
    sung.value = sung.value.map((points, i) =>
      i === index ? [...points.filter((p) => p.time > at - SUNG_MS), { time: at, pitch }] : points,
    );
  };
/** The wait mode holds the song at the next note any player still has to play. */
const waitingFor = () => {
  const due = runs.value.flatMap((run) => run.waitingFor() ?? []);
  return due.length ? Math.min(...due) : undefined;
};
/** The song clock without the backing from song time `at`: the page clock, or – in the wait mode – one that waits for each note. */
const ownClock = (at: number) =>
  practice.value.wait ? waitingClock(at, practice.value.speed, waitingFor) : pageClock(at, practice.value.speed);
const newRuns = () => (pass?.parts ?? []).map((part) => createRun(part.targets, options(part.adapter), songClock));
const options = (adapter: PlayAdapter): MatchOptions => ({
  difficulty: difficulty.value,
  rate: practice.value.speed,
  anyOctave: adapter.anyOctaveOn?.includes(difficulty.value),
  anyDrum: adapter.anyDrumOn?.includes(difficulty.value),
});
const scores = () => runs.value.map((run, i) => ({ name: pass?.parts[i]?.name ?? '', summary: run.finish() }));

/** A song handed over hears how it went. */
function tellResult(): void {
  const first = summaries.value[0];
  if (!first) {
    return;
  }
  const { level, speed, wait } = practice.value;
  const fair = level === ORIGINAL && speed === 1 && !wait && players.value[0]?.trackId === project.value?.tracks[0]?.id;
  handed?.onResult?.({ points: first.summary.points, accuracy: first.summary.accuracy, fair });
}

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
    if (!running.value || !runs.value.length || !pass) {
      return;
    }
    // every run is ticked; the song is over when all are
    const over = runs.value.map((run) => run.tick(page)).every(Boolean);
    if (!loop) {
      if (over) {
        summaries.value = scores();
        stop();
        tellResult();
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
      summaries.value = scores();
      passes.value++;
      runs.value = newRuns();
    }
  },
  { immediate: false },
);

async function start(): Promise<void> {
  summaries.value = [];
  sung.value = parts.value.map(() => []);
  sessions = [];
  try {
    // one by one: a player that cannot start stops the others again
    for (const [index, part] of parts.value.entries()) {
      sessions.push(await part.adapter.start(reportFor(index), { trace: traceFor(index), source: part.player.source || undefined }));
    }
  } catch (error) {
    sessions.forEach((s) => s.stop());
    sessions = [];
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
    parts: parts.value.map(({ name, adapter, targets }) => ({
      name,
      adapter,
      targets: loop ? targets.filter((tg) => tg.bar >= loop.from && tg.bar <= loop.to) : targets,
    })),
    loop,
  };
  passes.value = 0;
  runs.value = newRuns();
  own.start(performance.now());
  // from here, not from where the last run stopped (a jump back would count as a loop pass)
  now.value = own.songTime(performance.now());
  running.value = true;
  frames.resume();
}
/** "Practise these bars": the worst bar and the next in a loop, slower; the next start plays them. */
function practise(bar: number): void {
  practice.value = practiseBars(practice.value, bar, bars.value);
  summaries.value = [];
}
/** After a good run: the next arrangement level; the next start plays it. */
function levelUp(): void {
  practice.value = { ...practice.value, level: Math.min(ORIGINAL, practice.value.level + 1) as Level };
  summaries.value = [];
}
function stop(): void {
  frames.pause();
  sessions.forEach((s) => s.stop());
  sessions = [];
  backing.stop();
  running.value = false;
}
onBeforeUnmount(stop);
</script>

<template>
  <section data-testid="play-along">
    <TwButton size="sm" variant="ghost" class="mb-2" :to="handed?.back ?? '/library'" data-testid="play-along-back"
      >← {{ t(handed?.back ? 'play-along.page.back' : 'play-along.page.library') }}</TwButton
    >
    <TwPageHeader :title="song?.title ?? t('play-along.name')" :subtitle="t('play-along.page.subtitle')" />
    <TwAlert v-if="!song || failed" tone="error">{{ t('play-along.page.missing') }}</TwAlert>
    <TwAlert v-else-if="project && !tracks.length" tone="info">{{ t('play-along.page.noTracks') }}</TwAlert>
    <template v-else-if="project">
      <fieldset class="mb-3 space-y-2" :disabled="running">
        <PlayerSetup
          v-for="(player, index) in players"
          :key="index"
          :model-value="player"
          :tracks="tracks"
          :adapters="adapters"
          :index="index"
          :band="band"
          :midi-devices="midiDevices"
          @update:model-value="setPlayer(index, $event)"
          @remove="removePlayer(index)"
        />
        <TwButton size="sm" variant="ghost" data-testid="play-along-add-player" @click="addPlayer">
          ＋ {{ t('play-along.band.add') }}
        </TwButton>
      </fieldset>
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <fieldset class="contents" :disabled="running">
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
        :played="played"
        class="mb-4 max-w-xl"
      />
      <p class="mb-2 text-sm opacity-70" :class="NOTE_LOOKS[backingNote]" :data-backing="backingNote" data-testid="play-along-backing">
        {{ t(`play-along.page.backing.${backingNote}`) }}
      </p>
      <div class="space-y-4">
        <div v-for="(part, index) in parts" :key="index" :data-testid="band ? `play-along-lane-${index}` : undefined">
          <h2 v-if="band" class="mb-1 font-semibold">{{ t('play-along.band.player', { n: index + 1, track: part.name }) }}</h2>
          <PlayerLane
            :ctx="ctx"
            :project="project"
            :track-id="part.player.trackId"
            :lane="part.lane"
            :targets="part.targets"
            :outcomes="runs[index]?.outcomes ?? new Map()"
            :now="now"
            :sung="sung[index] ?? []"
            :shown="shown"
            :controls="running ? part.adapter.controls : undefined"
            :report="reports[index]!"
          />
        </div>
      </div>
      <ScoreSheet ref="score" :shown="shown === 'score'" />
      <p v-if="passes" class="mt-4 text-sm" data-testid="play-along-passes">{{ t('play-along.practice.passes', passes) }}</p>
      <div v-for="(result, index) in summaries" :key="index" class="mt-4">
        <h2 v-if="summaries.length > 1" class="mb-1 font-semibold">
          {{ t('play-along.band.player', { n: index + 1, track: result.name }) }}
        </h2>
        <RunResult :summary="result.summary" :level="practice.level" @practise="practise" @level-up="levelUp" />
      </div>
    </template>
  </section>
</template>
