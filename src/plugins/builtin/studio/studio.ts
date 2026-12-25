import { useIntervalFn } from '@vueuse/core';
import { computed, effectScope, shallowReactive, shallowRef, watch } from 'vue';
import {
  AppError,
  persisted,
  showNote,
  songEnd,
  timelineOf,
  type AutomationTarget,
  type Disposable,
  type Grid,
  type InstrumentRef,
  type PluginContext,
  type ServiceMap,
} from '@/plugin-api';
import { importAudio, trackName } from './importAudio';
import { notesOf, type PlayedNote } from './notes';
import { passesOf, punchAt, takeOf } from './take';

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
  /** The armed audio track it goes into; none: a track of its own. */
  trackId?: string;
  /** The loop it was made over: a take a pass. */
  loop?: { startTick: number; endTick: number };
  /** The bars it puts into its track (punch in and out), and where the song began before them. */
  punch?: { startTick: number; endTick: number; fromTick: number };
}

/** Notes being recorded into an instrument track. */
interface NoteTake {
  projectId: string;
  trackId: string;
  songTime: number;
  startTick: number;
  /** Keys still down, by pitch. */
  held: Map<number, { on: number; velocity: number }>;
  notes: PlayedNote[];
}

/** Instrument tracks begin with this one. */
export const FIRST_INSTRUMENT = 'instruments-basic.synth';

/** A punch keeps recording this long after its bars, for the crossfade (seconds). */
const PUNCH_TAIL_S = 0.1;

/** The studio: plays the open project and records new tracks into it. */
export function createStudio(ctx: PluginContext) {
  const audio = ctx.services.get('audio');
  const input = ctx.services.get('input');
  const settings = ctx.services.get('settings');
  /** Offered by the core; missing only in tests of other plugins. */
  const player = (() => {
    try {
      return ctx.services.get('player');
    } catch {
      return undefined;
    }
  })();
  const { engine, song, store } = audio;
  const scope = effectScope(true);

  const state = shallowRef<StudioState>('idle');
  /** Where the song is (seconds). */
  const position = shallowRef(0);
  /** How loud the microphone is, 0 … 1. */
  const level = shallowRef(0);
  const countIn = persisted(ctx.storage, 'countIn', true);
  const click = persisted(ctx.storage, 'click', true);
  /** Recording over the loop replaces those bars of the armed track, instead of making takes. */
  const punch = shallowRef(false);
  /** Bars heard before a punch (pro mode; simple mode hears one). */
  const preroll = persisted(ctx.storage, 'preroll', 1);
  /** Of the tracks: index into `ZOOMS`, and what clips snap to. */
  const zoom = persisted(ctx.storage, 'zoom', 3);
  const grid = persisted<Grid>(ctx.storage, 'grid', 'beat');
  /** The recordings on the tracks, as far as they are read. */
  const sources = shallowReactive(new Map<string, { sampleRate: number; frames: number; peaks?: Int16Array }>());
  let recording: Recording | undefined;
  let take: NoteTake | undefined;
  /** The instrument track the keys play – and the red button records notes into. */
  const armed = shallowRef<string>();
  /** Notes recorded snap to the grid. */
  const snapNotes = persisted(ctx.storage, 'snapNotes', true);
  /** Keys that sound now, by pitch, and how to let go of them. */
  const down = shallowReactive(new Map<number, () => void>());
  const midiDevices = shallowRef<string[]>();
  /** The lane of automation shown over its track's row, if any. */
  const automation = shallowRef<{ trackId: string; target: AutomationTarget }>();
  /** The range played over and over (and recorded a take a pass), if any. */
  const loop = shallowRef<{ startTick: number; endTick: number }>();
  const lastTakes = shallowRef<string>();
  function setLoop(range: { startTick: number; endTick: number } | undefined): void {
    song.setLoop(range);
    loop.value = range && { ...range };
  }
  /** The tools for the chords of the song are open. */
  const chordTools = shallowRef(false);
  /** The microphone is heard through the armed audio track's effects. */
  const monitoring = shallowRef(false);
  let unmonitor: (() => void) | undefined;
  const armedKind = () => project.value.tracks.find((t) => t.id === armed.value)?.kind;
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
    // a track that is gone plays no more
    watch(project, (p) => {
      if (armed.value && !p.tracks.some((t) => t.id === armed.value && (t.kind === 'instrument' || t.kind === 'audio'))) {
        armed.value = undefined;
      }
    });
    // another song: its own range, none yet
    watch(
      () => project.value.id,
      () => (loop.value = undefined),
    );
    // hearing oneself follows the armed audio track – and stops without one
    watch(armed, (id) => {
      if (monitoring.value) {
        void setMonitor(armedKind() === 'audio' && !!id);
      }
    });
  });

  function tick(): void {
    position.value = song.position;
    const db = meter?.read().db ?? -Infinity;
    level.value = Math.max(0, Math.min(1, 1 - db / FLOOR_DB));
    if (state.value === 'counting' && engine.context.currentTime >= (recording ?? take)!.songTime) {
      state.value = 'recording';
    }
    // a punch ends by itself, a moment after its bars – that moment is the crossfade's
    if (state.value === 'recording' && recording?.punch && position.value >= song.secondsAt(recording.punch.endTick) + PUNCH_TAIL_S) {
      song.stop();
    }
    if (state.value === 'playing' && position.value >= length.value) {
      song.stop();
      song.seek(0);
    }
  }

  // however it starts or stops: a button, a command, the metronome
  const changed = song.changed.on(() => {
    position.value = song.position;
    if ((recording || take) && !song.playing && (state.value === 'counting' || state.value === 'recording')) {
      void (take ? finishNotes() : finish());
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

  /** What the player hears comes this much after it is played (seconds). */
  function outputLatency(): number {
    const { baseLatency, outputLatency: out } = engine.context;
    return (baseLatency || 0) + (out || 0);
  }

  /** A key goes down (live, from a keyboard): the armed track's instrument plays it, and a recording keeps it. */
  function noteOn(pitch: number, velocity = 100, time = engine.context.currentTime): void {
    if (!armed.value || down.has(pitch)) {
      return;
    }
    down.set(pitch, player?.hold(armed.value, pitch, velocity) ?? (() => {}));
    take?.held.set(pitch, { on: time, velocity });
  }
  function noteOff(pitch: number, time = engine.context.currentTime): void {
    down.get(pitch)?.();
    down.delete(pitch);
    const held = take?.held.get(pitch);
    if (held) {
      take!.held.delete(pitch);
      take!.notes.push({ pitch, velocity: held.velocity, on: held.on, off: time });
    }
  }
  // a MIDI keyboard's notes, once connected; their time is the page clock's
  const midi = input.midi.onNote(({ type, note, velocity, time }) => {
    const at = engine.context.currentTime - Math.max(0, performance.now() - time) / 1000;
    if (type === 'on') {
      noteOn(note, velocity, at);
    } else {
      noteOff(note, at);
    }
  });
  async function connectMidi(): Promise<void> {
    await engine.resume();
    midiDevices.value = (await input.midi.connect()).map((d) => d.name);
  }

  /** Records notes into the armed instrument track, from the position on. */
  async function recordNotes(trackId: string): Promise<void> {
    state.value = 'starting';
    try {
      song.setLoop(undefined);
      audio.metronome.inSong = click.value;
      await execute('song.play', { countInBars: countIn.value ? 1 : 0 });
      const begin = song.stretches(0, engine.context.currentTime + 60)[0];
      if (!begin) {
        throw new AppError('command.failed', 'The song did not start');
      }
      take = { projectId: project.value.id, trackId, songTime: begin.time, startTick: song.tickAt(begin.from), held: new Map(), notes: [] };
      state.value = 'counting';
    } catch (error) {
      audio.metronome.inSong = false;
      song.stop();
      state.value = 'idle';
      throw error;
    }
  }

  async function finishNotes(): Promise<void> {
    const done = take!;
    take = undefined;
    state.value = 'saving';
    audio.metronome.inSong = false;
    const now = engine.context.currentTime;
    // keys still down end with the song
    done.held.forEach(({ on, velocity }, pitch) => done.notes.push({ pitch, velocity, on, off: now }));
    try {
      const shape = {
        songTime: done.songTime,
        startTick: done.startTick,
        latency: outputLatency(),
        grid: snapNotes.value ? grid.value : ('off' as const),
        timeline: timeline.value,
      };
      const notes = notesOf(done.notes, shape);
      const lengthTicks = notesOf([{ pitch: 0, velocity: 1, on: done.songTime, off: now }], { ...shape, grid: 'off' })[0]!.durationTicks;
      if (!notes.length || project.value.id !== done.projectId) {
        ctx.ui.toast({ kind: 'info', text: notes.length ? 'studio.lost' : 'studio.noNotes' });
        return;
      }
      const end = Math.max(lengthTicks, ...notes.map((n) => n.tick + n.durationTicks));
      await execute('noteClip.add', { trackId: done.trackId, startTick: done.startTick, lengthTicks: end, notes });
    } catch (error) {
      tell(error);
    } finally {
      song.seek(0);
      state.value = 'idle';
    }
  }

  /** A new instrument track, played by the keys from now on. */
  async function addInstrumentTrack(): Promise<void> {
    const n = project.value.tracks.filter((t) => t.kind === 'instrument').length + 1;
    armed.value = await execute<string>('studio.addInstrumentTrack', { name: ctx.i18n.t('studio.instrumentTrack', { n }) });
  }

  /** Hears the microphone through the armed audio track – its effects, its fader – or stops. Wear headphones. */
  async function setMonitor(on: boolean): Promise<void> {
    unmonitor?.();
    unmonitor = undefined;
    monitoring.value = false;
    if (!on || !armed.value || armedKind() !== 'audio' || !player) {
      return;
    }
    await engine.resume();
    const mic = await input.input.acquire();
    const stop = player.monitor(armed.value, mic.source);
    unmonitor = () => {
      stop();
      mic.dispose();
    };
    monitoring.value = true;
  }

  /**
   * Records from the position: notes into the armed instrument track; else the microphone – into the armed audio track,
   * or a track of its own.
   */
  async function record(): Promise<void> {
    if (state.value !== 'idle') {
      return;
    }
    if (armed.value && armedKind() === 'instrument') {
      return recordNotes(armed.value);
    }
    state.value = 'starting';
    const open: Disposable[] = [];
    let writer: Writer | undefined;
    try {
      await engine.resume();
      const mic = await input.input.acquire();
      open.push(mic);
      writer = await store.create({ sampleRate: engine.context.sampleRate, channels: 1 }, tell);
      const trackId = armed.value;
      const now: Recording = {
        projectId: project.value.id,
        writer,
        firstFrame: -1,
        frames: 0,
        songTime: Infinity,
        startTick: 0,
        open,
        trackId,
      };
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
      if (punch.value && loop.value && trackId && armedKind() === 'audio') {
        // a punch: the song from a bar or two before, played through once
        const tl = timeline.value;
        const fromTick = tl.barStart(Math.max(0, tl.bar(loop.value.startTick) - (settings.mode() === 'pro' ? preroll.value : 1)));
        song.setLoop(undefined);
        song.seek(song.secondsAt(fromTick));
        now.punch = { ...loop.value, fromTick };
      } else if (loop.value) {
        // over a loop: from its start, a take a pass
        song.seek(song.secondsAt(loop.value.startTick));
        now.loop = loop.value;
      }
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
      const latency = (input.latency.ms() ?? outputLatency() * 1000) / 1000;
      const kept = takeOf({ firstFrame: done.firstFrame, frames, sampleRate }, done.songTime, latency);
      // nothing to keep – or another project was opened meanwhile, where it does not belong
      if (!kept || project.value.id !== done.projectId) {
        ctx.ui.toast({ kind: 'info', text: kept ? 'studio.lost' : 'studio.tooShort' });
        await store.remove(id);
        return;
      }
      const into = done.trackId && project.value.tracks.some((t) => t.id === done.trackId && t.kind === 'audio') ? done.trackId : undefined;
      if (done.punch && into) {
        const recorded = { firstFrame: done.firstFrame, frames, sampleRate };
        const start = song.secondsAt(done.startTick);
        const at = punchAt(recorded, done.songTime, latency, song.secondsAt(done.punch.startTick) - start);
        // stopped early: only as far as it was recorded
        const heard = start + (done.firstFrame + frames) / sampleRate - done.songTime - latency;
        const endTick = Math.min(done.punch.endTick, song.tickAt(heard));
        if (at === undefined || endTick <= done.punch.startTick) {
          ctx.ui.toast({ kind: 'info', text: 'studio.tooShort' });
          await store.remove(id);
          return;
        }
        await execute('clip.punch', { trackId: into, sourceId: id, startTick: done.punch.startTick, endTick, offsetSamples: at });
        ctx.ui.toast({ kind: 'success', text: 'studio.punched' });
        return;
      }
      if (done.loop) {
        const loopSeconds = song.secondsAt(done.loop.endTick) - song.secondsAt(done.loop.startTick);
        const passes = passesOf({ firstFrame: done.firstFrame, frames, sampleRate }, done.songTime, latency, loopSeconds);
        if (passes.length) {
          const name = ctx.i18n.t('studio.trackName', { n: project.value.tracks.length + 1 });
          const trackId = await execute<string>('takes.add', {
            trackId: into,
            name,
            sourceId: id,
            startTick: done.loop.startTick,
            passes: passes.map((pass) => ({ offsetSamples: pass.offset, lengthSamples: pass.length })),
          });
          ctx.ui.toast({ kind: 'success', text: 'studio.takesMade', params: { n: passes.length } });
          lastTakes.value = trackId;
          return;
        }
      }
      const clip = { sourceId: id, startTick: done.startTick, offsetSamples: kept.offset, lengthSamples: kept.length };
      if (done.trackId && project.value.tracks.some((t) => t.id === done.trackId && t.kind === 'audio')) {
        await execute('clip.add', { trackId: done.trackId, ...clip });
      } else {
        await execute('studio.addRecording', { ...clip, name: ctx.i18n.t('studio.trackName', { n: project.value.tracks.length + 1 }) });
      }
    } catch (error) {
      tell(error);
    } finally {
      if (done.punch) {
        // ready to try again
        song.setLoop(loop.value);
        song.seek(song.secondsAt(done.punch.fromTick));
      } else {
        song.seek(done.loop ? song.secondsAt(done.loop.startTick) : 0);
      }
      state.value = 'idle';
    }
  }

  /** A SoundFont: its sounds to choose from, for the armed instrument track or a new one. */
  async function addSoundFont(file: File): Promise<void> {
    try {
      const font = await ctx.services.get('soundFonts').add(file);
      await execute('soundfonts.open', { font, ...(armedKind() === 'instrument' ? { trackId: armed.value } : {}) });
    } catch (error) {
      tell(error);
    }
  }

  /**
   * Audio files as tracks of their own, from the position on. Files that cannot be read are told, the others go in.
   * A SoundFont or a ZIP of SFZ instruments instead opens its sounds.
   */
  async function addFiles(dropped: readonly File[]): Promise<void> {
    if (state.value !== 'idle' || !dropped.length) {
      return;
    }
    const files = dropped.filter((f) => !/\.(sf[23z]|zip)$/i.test(f.name));
    const font = dropped.find((f) => !files.includes(f));
    state.value = 'importing';
    try {
      const startTick = song.positionTick;
      for (const file of files) {
        try {
          const { id, frames } = await importAudio(file, audio, project.value.sampleRate);
          if (!frames) {
            await store.remove(id);
            continue;
          }
          await execute('studio.addRecording', { sourceId: id, startTick, offsetSamples: 0, lengthSamples: frames, name: trackName(file) });
        } catch (error) {
          tell(error);
        }
      }
      if (font) {
        await addSoundFont(font);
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
    /** Pro mode: the tools beyond the red button. */
    pro: computed(() => settings.mode() === 'pro'),
    /** Whether a command is there – one of another plugin, which may be switched off. */
    has: (id: string) => ctx.commands.list().some((c) => c.id === id),
    /** "A3", "F♯4" … of a MIDI note, to show it. */
    noteName: (note: number) => showNote(ctx.services.get('theory').noteName(note)),
    play,
    record,
    chordTools,
    /** The three-note chords of a key. */
    keyChords: (key: Parameters<ServiceMap['theory']['keyChords']>[0]) => ctx.services.get('theory').keyChords(key),
    /** A chord on the piano, to know what it sounds like – not into a playing song. */
    hearChord(symbol: string): void {
      const chord = ctx.services.get('theory').chordTones(symbol);
      if (!chord || song.playing) {
        return;
      }
      const from = (low: number, pc: number) => low + ((((pc - low) % 12) + 12) % 12);
      try {
        void ctx.services.get('sounds').play('piano', [from(40, chord.bass), ...chord.tones.map((pc) => from(57, pc))]);
      } catch {
        // the plugin with the sounds is off: silent
      }
    },
    /** The tick the song ends at, in whole bars. */
    end: () => songEnd(project.value, (id) => store.info(id)),
    addFiles,
    acceptedFiles: () => audio.files.accept(),
    automation,
    loop,
    setLoop,
    punch,
    preroll,
    /** The track the last takes went to. */
    lastTakes,
    armed,
    /** What the armed track is: `instrument`, `audio` or nothing. */
    armedKind,
    monitoring,
    setMonitor,
    snapNotes,
    down,
    midiDevices,
    noteOn,
    noteOff,
    connectMidi,
    addInstrumentTrack,
    /** The effects there are, with their knobs. */
    effects: () => {
      try {
        return ctx.services.get('effects').list();
      } catch {
        return [];
      }
    },
    /** The note effects there are, in the order they make sense. */
    noteEffects: () => {
      try {
        return ctx.services.get('noteEffects').list();
      } catch {
        return [];
      }
    },
    /** The instruments there are to choose from. */
    instruments: () => {
      try {
        return ctx.services.get('instruments').list();
      } catch {
        return [];
      }
    },
    /** What plays a track: the instrument it names, or one that fits. */
    instrumentOf: (ref: InstrumentRef) => {
      try {
        return ctx.services.get('instruments').forTrack(ref);
      } catch {
        return undefined;
      }
    },
    midiSupported: () => input.midi.supported(),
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
        down.forEach((release) => release());
        unmonitor?.();
        midi.dispose();
        changed.dispose();
        scope.stop();
      },
    } satisfies Disposable,
  };
}

export type Studio = ReturnType<typeof createStudio>;
