import { useIntervalFn } from '@vueuse/core';
import { computed, effectScope, shallowReactive, shallowRef, watch } from 'vue';
import { AppError, persisted, timelineOf, type Disposable, type PluginContext, type ServiceMap } from '@/plugin-api';
import { takeOf } from './take';

/** `counting`: the clicks before a recording; `saving`: a recording is being finished. */
export type StudioState = 'idle' | 'starting' | 'counting' | 'recording' | 'saving' | 'playing';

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
  /** Sample rates of the sources on the tracks, as far as known. */
  const rates = shallowReactive(new Map<string, number>());
  let recording: Recording | undefined;
  let meter: ReturnType<typeof input.createLevelMeter> | undefined;

  const project = computed(() => ctx.project.get());
  const clips = computed(() => project.value.tracks.flatMap((t) => (t.kind === 'audio' ? t.clips : [])));
  /** The end of the last clip (seconds). */
  const length = computed(() => {
    const timeline = timelineOf(project.value);
    const ends = clips.value.map((c) => timeline.ms(c.startTick) / 1000 + c.lengthSamples / (rates.get(c.sourceId) ?? 48_000));
    return Math.max(0, ...ends);
  });

  scope.run(() => {
    watch(
      clips,
      (all) =>
        all.forEach(({ sourceId }) => {
          if (!rates.has(sourceId)) {
            store.info(sourceId).then(
              ({ sampleRate }) => rates.set(sourceId, sampleRate),
              () => {}, // gone: the player says so
            );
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

  /** Stops playing or recording. */
  const stop = () => song.stop();

  return {
    state,
    position,
    length,
    level,
    countIn,
    click,
    project,
    execute,
    tell,
    play,
    record,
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
