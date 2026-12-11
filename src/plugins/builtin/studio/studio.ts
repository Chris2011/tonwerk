import { useIntervalFn } from '@vueuse/core';
import { computed, effectScope, shallowReactive, shallowRef, watch } from 'vue';
import { AppError, persisted, timelineOf, type Disposable, type PluginContext, type ServiceMap } from '@/plugin-api';
import type { Grid } from './arrange';
import { importAudio, trackName } from './importAudio';
import { takeOf } from './take';

/** `counting`: the clicks before a recording; `saving`: a recording is being finished; `importing`: files are read. */
export type StudioState = 'idle' | 'starting' | 'counting' | 'recording' | 'saving' | 'playing' | 'importing';

const TICK_MS = 50;
/** The quietest sound the level shows (dB). */
const FLOOR_DB = -60;

type Writer = Awaited<ReturnType<ServiceMap['audio']['store']['create']>>;

/** A recording under way. */
interface Recording {
  projectId: string;
  writer: Writer;
  /** Frame of the audio clock its first sample was heard at, and how many there are. */
  firstFrame: number;
  frames: number;
  /** When (audio clock) the song begins, and where in it. */
  songTime: number;
  startTick: number;
  open: Disposable[];
}

/** The studio: plays the open project and records new tracks into it. */
export function createStudio(ctx: PluginContext) {
  const audio = ctx.services.get('audio');
  const input = ctx.services.get('input');
  const { engine, song, store } = audio;
  const scope = effectScope(true);

  const state = shallowRef<StudioState>('idle');
  /** Where the song is (seconds). */
  const position = shallowRef(0);
  /** How loud the microphone is, 0 … 1. */
  const level = shallowRef(0);
  const countIn = persisted(ctx.storage, 'countIn', true);
  const click = persisted(ctx.storage, 'click', true);
  /** Of the tracks: index into `ZOOMS`, and what clips snap to. */
  const zoom = persisted(ctx.storage, 'zoom', 3);
  const grid = persisted<Grid>(ctx.storage, 'grid', 'beat');
  /** The recordings on the tracks, as far as they are read. */
  const sources = shallowReactive(new Map<string, { sampleRate: number; frames: number; peaks?: Int16Array }>());
  let recording: Recording | undefined;
  let meter: ReturnType<typeof input.createLevelMeter> | undefined;

  const project = computed(() => ctx.project.get());
  const clips = computed(() => project.value.tracks.flatMap((t) => (t.kind === 'audio' ? t.clips : [])));
  const timeline = computed(() => timelineOf(project.value));
  /** How long a clip is (seconds). */
  const clipSeconds = (clip: { sourceId: string; lengthSamples: number }) =>
    clip.lengthSamples / (sources.get(clip.sourceId)?.sampleRate ?? 48_000);
  /** The end of the last clip (seconds). */
  const length = computed(() => {
    const ends = project.value.tracks.flatMap((track) =>
      track.kind === 'audio'
        ? track.clips.map((c) => timeline.value.ms(c.startTick) / 1000 + clipSeconds(c))
        : track.kind === 'instrument'
          ? track.clips.map((c) => timeline.value.ms(c.startTick + c.lengthTicks) / 1000)
          : [],
    );
    return Math.max(0, ...ends);
  });

  async function load(id: string): Promise<void> {
    try {
      const { sampleRate, frames } = await store.info(id);
      sources.set(id, { sampleRate, frames });
      sources.set(id, { sampleRate, frames, peaks: await store.peaks(id) });
    } catch {
      // gone: the player says so
    }
  }

  scope.run(() => {
    watch(
      clips,
      (all) =>
        all.forEach(({ sourceId }) => {
          if (!sources.has(sourceId)) {
            void load(sourceId);
          }
        }),
      { immediate: true },
    );
    useIntervalFn(tick, TICK_MS);
  });

  function tick(): void {
    position.value = song.position;
    const db = meter?.read().db ?? -Infinity;
    level.value = Math.max(0, Math.min(1, 1 - db / FLOOR_DB));
    if (state.value === 'counting' && engine.context.currentTime >= recording!.songTime) {
      state.value = 'recording';
    }
    if (state.value === 'playing' && position.value >= length.value) {
      song.stop();
      song.seek(0);
    }
  }

  // however it starts or stops: a button, a command, the metronome
  const changed = song.changed.on(() => {
    position.value = song.position;
    if (recording && !song.playing && (state.value === 'counting' || state.value === 'recording')) {
      void finish();
    } else if (state.value === 'idle' && song.playing) {
      state.value = 'playing';
    } else if (state.value === 'playing' && !song.playing) {
      state.value = 'idle';
    }
  });

  async function execute<R>(id: string, params?: unknown): Promise<R> {
    const result = await ctx.commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  function tell(error: unknown): void {
    const { code, params } = error instanceof AppError ? error : new AppError('command.failed', String(error));
    ctx.ui.toast({ kind: 'error', text: `errors.${code}`, params });
  }

  async function play(): Promise<void> {
    if (song.position >= length.value - 0.05) {
      song.seek(0);
    }
    await execute('song.play');
  }

  /** Records from the position into a track of its own. */
  async function record(): Promise<void> {
    if (state.value !== 'idle') {
      return;
    }
    state.value = 'starting';
    const open: Disposable[] = [];
    let writer: Writer | undefined;
    try {
      await engine.resume();
      const mic = await input.input.acquire();
      open.push(mic);
      writer = await store.create({ sampleRate: engine.context.sampleRate, channels: 1 }, tell);
      const now: Recording = { projectId: project.value.id, writer, firstFrame: -1, frames: 0, songTime: Infinity, startTick: 0, open };
      const levels = input.createLevelMeter(mic.source);
      meter = levels;
      open.push({
        dispose: () => {
          meter = undefined;
          levels.dispose();
        },
      });
      open.unshift(
        await input.tap(mic.source, ({ frame, samples }) => {
          if (now.firstFrame < 0) {
            now.firstFrame = frame;
          }
          // the device skipped some: silence instead, so that the rest stays in time
          const missing = frame - now.firstFrame - now.frames;
          if (missing > 0) {
            now.writer.write([new Float32Array(missing)]);
            now.frames += missing;
          }
          now.writer.write([samples]);
          now.frames += samples.length;
        }),
      );
      song.setLoop(undefined);
      audio.metronome.inSong = click.value;
      await execute('song.play', { countInBars: countIn.value ? 1 : 0 });
      const begin = song.stretches(0, engine.context.currentTime + 60)[0];
      if (!begin) {
        throw new AppError('command.failed', 'The song did not start');
      }
      now.songTime = begin.time;
      now.startTick = song.tickAt(begin.from);
      recording = now;
      state.value = 'counting';
    } catch (error) {
      audio.metronome.inSong = false;
      song.stop();
      open.forEach((o) => o.dispose());
      await writer?.discard().catch(() => {});
      state.value = 'idle';
      throw error;
    }
  }

  async function finish(): Promise<void> {
    const done = recording!;
    recording = undefined;
    state.value = 'saving';
    audio.metronome.inSong = false;
    done.open.forEach((o) => o.dispose());
    try {
      const { sampleRate, frames, id } = await done.writer.finish();
      const { baseLatency, outputLatency } = engine.context;
      const latency = (input.latency.ms() ?? ((baseLatency || 0) + (outputLatency || 0)) * 1000) / 1000;
      const take = takeOf({ firstFrame: done.firstFrame, frames, sampleRate }, done.songTime, latency);
      // nothing to keep – or another project was opened meanwhile, where it does not belong
      if (!take || project.value.id !== done.projectId) {
        ctx.ui.toast({ kind: 'info', text: take ? 'studio.lost' : 'studio.tooShort' });
        await store.remove(id);
        return;
      }
      await execute('studio.addRecording', {
        sourceId: id,
        startTick: done.startTick,
        offsetSamples: take.offset,
        lengthSamples: take.length,
        name: ctx.i18n.t('studio.trackName', { n: project.value.tracks.length + 1 }),
      });
    } catch (error) {
      tell(error);
    } finally {
      song.seek(0);
      state.value = 'idle';
    }
  }

  /** Audio files as tracks of their own, from the position on. Files that cannot be read are told, the others go in. */
  async function addFiles(files: readonly File[]): Promise<void> {
    if (state.value !== 'idle' || !files.length) {
      return;
    }
    state.value = 'importing';
    try {
      const startTick = song.positionTick;
      for (const file of files) {
        try {
          const { id, frames } = await importAudio(file, store, project.value.sampleRate);
          if (!frames) {
            await store.remove(id);
            continue;
          }
          await execute('studio.addRecording', { sourceId: id, startTick, offsetSamples: 0, lengthSamples: frames, name: trackName(file) });
        } catch (error) {
          tell(error);
        }
      }
    } finally {
      state.value = 'idle';
    }
  }

  /** Stops playing or recording. */
  const stop = () => song.stop();

  return {
    state,
    position,
    length,
    level,
    countIn,
    click,
    zoom,
    grid,
    project,
    timeline,
    sources,
    clipSeconds,
    execute,
    tell,
    /** Whether a command is there – one of another plugin, which may be switched off. */
    has: (id: string) => ctx.commands.list().some((c) => c.id === id),
    play,
    record,
    addFiles,
    stop,
    seek: (seconds: number) => song.seek(seconds),
    /** Hours of recordings that still fit on the device; undefined when the browser does not say. */
    async hoursLeft(): Promise<number | undefined> {
      const bytes = await store.free();
      return bytes === undefined ? undefined : bytes / (48_000 * 4 * 3600);
    },
    disposable: {
      dispose() {
        stop();
        changed.dispose();
        scope.stop();
      },
    } satisfies Disposable,
  };
}

export type Studio = ReturnType<typeof createStudio>;
