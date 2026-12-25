import type { AudioEngine } from '@/audio/audioEngine';
import type { SongTransport, Stretch } from '@/audio/songTransport';
import type { AudioStore, PlayableSource } from '@/audio/store/audioStore';
import { systemTimer, type Timer } from '@/audio/transport';
import { timelineOf } from '@/project/timeline';
import { PPQ, type AudioClip, type InstrumentTrack, type Project, type Track } from '@/project/types';
import type { Effect, EffectRegistry } from '@/effects/effects';
import type { NoteEffectRegistry } from '@/noteEffects/noteEffects';
import type { Instrument, InstrumentRegistry } from '@/instruments/instruments';
import { Channels, gainOf } from './channels';
import { Freezer, withoutEffects, type FreezerDeps } from './freezer';
import { LiveKeys, type LiveClock } from './liveKeys';
import { ListenNode, type Listening } from './listening';
import { activeLanes, automationEvents, valueAt } from '@/project/automation';
import { notesIn } from './notes';
import { piecesOf, shapeGain, type Piece, type PlayedClip } from './pieces';

/** Clips are read and scheduled in windows this long, the next one before the last has begun (seconds). */
const WINDOW_S = 5;
const WAKE_MS = 500;
/** From an edit to its sound (seconds): time to read the audio anew. */
const EDIT_S = 0.06;
/** What sounds is faded out this fast when it has to stop (seconds). */
const DROP_S = 0.003;
/** A line is followed this finely (seconds): straight in dB is curved in gain. */
export const CURVE_S = 0.05;

export interface PlayerDeps {
  /** Who makes the effects of the inserts; without it they are left out. */
  effects?: Pick<EffectRegistry, 'get'>;
  /** Who changes notes on their way to the instrument; without it they are played as they are. */
  noteEffects?: Pick<NoteEffectRegistry, 'chain'>;
  /** Who plays the instrument tracks; without it they are silent. */
  instruments?: Pick<InstrumentRegistry, 'forTrack'>;
  engine: Pick<AudioEngine, 'context' | 'master' | 'resume'>;
  song: SongTransport;
  store: Pick<AudioStore, 'atRate' | 'read'>;
  /** A source that cannot be played; told once. */
  onError(error: unknown): void;
  timer?: Timer;
  /** Makes the audio of frozen tracks; without it they play live. */
  freeze?: Pick<FreezerDeps, 'render' | 'remove'>;
}

/** What is scheduled between two changes, so that it can be dropped as one. */
interface Pass {
  /** One gain a track, to fade it out. */
  gains: Map<string, GainNode>;
  sources: Set<AudioBufferSourceNode>;
}

/** Plays the audio clips of the open project along the song transport, through a channel a track (ADR-007). */
export class ProjectPlayer {
  private project: Project | undefined;
  private channels: Channels | undefined;
  private pass: Pass = { gains: new Map(), sources: new Set() };
  /** Scheduled up to here (audio clock); `begins`: nothing of this pass yet. */
  private cursor = 0;
  private begins = true;
  private handle: unknown;
  private clips = '';
  private tempo = '';
  private readonly sources = new Map<string, Promise<PlayableSource>>();
  private readonly failed = new Set<string>();
  /** Between the mix and the speakers: made with the channels. */
  private listenNode: ListenNode | undefined;
  /** The instrument of each instrument track, and what it was made from. */
  private readonly instruments = new Map<string, { made: string; instrument: Instrument }>();

  /** Keys played live, a track each. */
  private readonly keys = new Map<string, LiveKeys>();

  private readonly freezer: Freezer | undefined;

  constructor(private readonly deps: PlayerDeps) {
    this.freezer =
      deps.freeze &&
      new Freezer({
        ...deps.freeze,
        project: () => this.project,
        idle: () => !deps.song.playing,
        changed: () => this.setProject(this.project!),
      });
    deps.song.changed.on(() => this.restart(0));
  }

  /** Plays on from the position; call it in the handler of a click. */
  async play(countInBars = 0): Promise<void> {
    const { engine } = this.deps;
    await engine.resume();
    // sources at another rate are resampled first, or the beginning would be missing; errors come when they should sound
    const clips = this.project?.tracks.flatMap((t) => this.clipsOf(t)) ?? [];
    await Promise.allSettled(clips.map((clip) => this.sourceOf(clip.sourceId, engine.context.sampleRate)));
    // and so are the recordings instruments play; without them the rest plays
    const tracks = this.project?.tracks.flatMap((t) => (t.kind === 'instrument' && !this.freezer?.clipOf(t) ? [t] : [])) ?? [];
    await Promise.all(
      tracks.map((t) =>
        this.deps.instruments
          ?.forTrack(t.instrument)
          ?.prepare?.(
            engine.context,
            this.notesOf(t).map((n) => n.pitch),
          )
          .catch(this.deps.onError),
      ),
    );
    if (this.project) {
      const channels = this.update();
      this.makeInstruments();
      const loading = [channels, ...[...this.instruments.values()].map((i) => i.instrument)].map((made) => made.ready?.());
      await Promise.all(loading.map((one) => one?.catch(this.deps.onError)));
    }
    this.deps.song.play(countInBars);
  }

  /** What plays a track now – its instrument, or the effect in one of its slots (`master` for the whole mix). */
  made(trackId: string, insertId?: string): Instrument | Effect | undefined {
    if (!this.project) {
      return undefined;
    }
    this.thaw(trackId);
    const channels = this.update();
    this.makeInstruments();
    return insertId ? channels.effect(trackId, insertId) : this.instruments.get(trackId)?.instrument;
  }

  /**
   * Listens to a sound live through a track's channel – its effects, its fader – e.g. a guitar through an amp while
   * recording. Gives back how to stop.
   */
  monitor(trackId: string, source: AudioNode): () => void {
    if (!this.project) {
      return () => {};
    }
    this.thaw(trackId);
    const input = this.update().input(trackId);
    if (!input) {
      return () => {};
    }
    source.connect(input);
    return () => source.disconnect(input);
  }

  /** What plays on a track: the audio it was frozen to, or its clips. */
  private clipsOf(track: Track): readonly AudioClip[] {
    const frozen = this.freezer?.clipOf(track);
    return frozen ? [frozen] : track.kind === 'audio' ? track.clips : [];
  }

  /** A track that is played live needs its effects, not what they made. */
  private thaw(trackId: string): void {
    const track = this.project?.tracks.find((t) => t.id === trackId);
    if (track && this.freezer?.take(track)) {
      this.setProject(this.project!);
    }
  }

  /** What is scheduled, so that a change of it is seen. */
  private look(): string {
    return JSON.stringify(
      this.project!.tracks.map((t) => [
        t.id,
        this.clipsOf(t),
        t.kind === 'instrument' && !this.freezer?.clipOf(t) && [t.clips, t.instrument, t.noteEffects],
        t.kind === 'instrument' && t.noteEffects?.length && [this.project!.keyMap, this.project!.chords],
        t.automation,
      ]),
    );
  }

  /** The channels of the open project, made the first time; a track listened to alone is soloed here only. */
  private update(): Channels {
    const { engine } = this.deps;
    this.listenNode ??= new ListenNode(engine.context, engine.master);
    this.channels ??= new Channels(engine.context, this.listenNode.input, this.deps.effects);
    const alone = this.listenNode.state.trackId;
    const given = this.project!.tracks.map((t) => (this.freezer?.clipOf(t) ? withoutEffects(t) : t));
    const tracks = alone ? given.map((t) => ({ ...t, solo: t.id === alone })) : given;
    this.channels.update(tracks, this.project!.masterDb, this.project!.vcas, this.project!.masterInserts);
    return this.channels;
  }

  /** How the mix is heard (`dim`, `mono`, a track alone): only here, never in the project or an export. */
  listen(listening: Partial<Listening>): void {
    const { engine } = this.deps;
    this.listenNode ??= new ListenNode(engine.context, engine.master);
    this.listenNode.set(listening);
    if (this.project) {
      this.update();
    }
  }

  /** How the mix is heard now. */
  listening(): Readonly<Listening> {
    return (this.listenNode ??= new ListenNode(this.deps.engine.context, this.deps.engine.master)).state;
  }

  /** How loud each channel is now (its highest sample after the fader), and `master`; empty while nothing has played. */
  meters(): Map<string, number> {
    return this.channels?.peaks() ?? new Map();
  }

  /**
   * A note on a track's instrument, now – played live, from a keyboard. Gives back how to let go of it; nothing happens
   * on a track without an instrument.
   */
  hold(trackId: string, pitch: number, velocity: number): () => void {
    const { engine } = this.deps;
    if (!this.project) {
      return () => {};
    }
    this.thaw(trackId);
    this.update();
    this.makeInstruments();
    let keys = this.keys.get(trackId);
    if (!keys) {
      keys = new LiveKeys({
        now: () => engine.context.currentTime,
        timer: this.deps.timer ?? systemTimer,
        instrument: () => this.instruments.get(trackId)?.instrument,
        chain: () => {
          const track = this.project?.tracks.find((t) => t.id === trackId);
          return track?.kind === 'instrument' ? this.chainOf(track) : undefined;
        },
        clock: () => this.liveClock(),
      });
      this.keys.set(trackId, keys);
    }
    return keys.down(pitch, velocity);
  }

  /** The song's clock while it plays; else one that begins a bar now, at the tempo where the song is. */
  private liveClock(): LiveClock {
    const { engine, song } = this.deps;
    const now = engine.context.currentTime;
    const here = song.positionTick;
    if (song.playing) {
      const from = song.position;
      return { tickAt: (time) => song.tickAt(from + time - now), timeAt: (tick) => now + song.secondsAt(tick) - from };
    }
    // the chord where the song stands is the one played to
    const start = Math.round(here / PPQ) * PPQ;
    const second = song.tickAt(song.secondsAt(start) + 1) - start;
    return { tickAt: (time) => start + (time - now) * second, timeAt: (tick) => now + (tick - start) / second };
  }

  /** What the note effects of a track do, if it has any. */
  private chainOf(track: InstrumentTrack) {
    return this.deps.noteEffects?.chain(track.noteEffects, this.project!);
  }

  /** The notes a track plays in a stretch of the song, through its note effects. */
  private notesOf(track: InstrumentTrack, from?: number, to?: number) {
    return notesIn(track, this.deps.song.timeline, from, to, this.chainOf(track)?.apply);
  }

  /** The open project, whenever it changes: called with the same project again for an edit. */
  setProject(project: Project): void {
    const { song } = this.deps;
    const other = project.id !== this.project?.id;
    if (other && this.project) {
      song.stop();
      song.setLoop(undefined);
      song.seek(0);
      this.sources.clear();
      this.failed.clear();
      this.freezer?.reset();
      this.keys.forEach((keys) => keys.stop());
      this.keys.clear();
    }
    this.project = project;
    if (this.channels) {
      this.update();
    }

    const clips = this.look();
    const tempo = JSON.stringify([project.tempoMap, project.meterMap]);
    const edited = clips !== this.clips;
    this.clips = clips;
    if (tempo !== this.tempo) {
      this.tempo = tempo;
      song.setTimeline(timelineOf(project)); // restarts by itself
    } else if (edited && song.playing) {
      this.restart(EDIT_S);
    } else if (edited && this.channels) {
      // stopped: what the lanes say at the position, so that a fader shows what will play
      this.holdAutomation(this.deps.engine.context.currentTime);
    }
    this.freezer?.later();
  }

  /** Drops what is scheduled and, while the song plays, begins anew – both in `delay` seconds. */
  private restart(delay: number): void {
    const { engine, song } = this.deps;
    const timer = this.deps.timer ?? systemTimer;
    if (this.handle !== undefined) {
      this.drop(engine.context.currentTime + delay);
      timer.clear(this.handle);
      this.handle = undefined;
    }
    this.freezer?.swap();
    if (!song.playing || !this.project) {
      this.freezer?.later();
      return;
    }
    this.update();
    this.makeInstruments();
    this.clips = this.look();
    this.cursor = engine.context.currentTime + delay;
    this.begins = true;
    this.handle = timer.set(() => {
      this.freezer?.watch(engine.context.currentTime, performance.now() / 1000);
      this.schedule();
    }, WAKE_MS);
    this.schedule();
  }

  private drop(at: number): void {
    for (const { gain } of this.pass.gains.values()) {
      gain.setValueAtTime(1, at);
      gain.linearRampToValueAtTime(0, at + DROP_S);
    }
    this.pass.sources.forEach((source) => source.stop(at + DROP_S));
    this.instruments.forEach(({ instrument }) => instrument.silence(at));
    this.pass = { gains: new Map(), sources: new Set() };
    this.holdAutomation(at);
  }

  /** Every lane of automation dropped from `at` on, and held at its value where the song is. */
  private holdAutomation(at: number): void {
    const tick = this.deps.song.positionTick;
    for (const track of this.project?.tracks ?? []) {
      for (const lane of activeLanes(track.automation)) {
        for (const { param, scale } of this.channels?.automatable(track.id, lane.target) ?? []) {
          param.cancelScheduledValues(at);
          param.setValueAtTime(scale(valueAt(lane.points, tick)), at);
        }
      }
    }
  }

  /** The lanes of a track along these stretches: ramps on the audio clock, set anew where the song jumps. */
  private automate(trackId: string, lanes: ReturnType<typeof activeLanes>, stretches: Stretch[], begins: boolean): void {
    const { song } = this.deps;
    for (const lane of lanes) {
      const moved = this.channels?.automatable(trackId, lane.target) ?? [];
      stretches.forEach(({ time, from, to }, i) => {
        // followed finely: a straight line in dB is a curve in gain – for an effect's knob too
        const events = automationEvents(lane.points, song, from, to, lane.target === 'pan' ? undefined : CURVE_S);
        events.forEach(({ at, value }, k) => {
          const when = time + at - from;
          for (const { param, scale } of moved) {
            if (k === 0 && (begins || i > 0)) {
              param.setValueAtTime(scale(value), when);
            } else if (k > 0) {
              param.linearRampToValueAtTime(scale(value), when);
            }
          }
        });
      });
    }
  }

  private schedule(): void {
    const { engine, song } = this.deps;
    const now = engine.context.currentTime;
    this.cursor = Math.max(this.cursor, now);
    while (this.cursor < now + WINDOW_S) {
      const stretches = song.stretches(this.cursor, this.cursor + WINDOW_S);
      this.cursor += WINDOW_S;
      if (!stretches.length) {
        continue; // counting in
      }
      const { begins, pass } = this;
      this.begins = false;
      for (const track of this.project!.tracks) {
        this.automate(track.id, activeLanes(track.automation), stretches, begins);
        this.clipsOf(track).forEach((clip) => void this.playClip(track.id, clip, stretches, begins, pass));
        if (track.kind === 'instrument' && !this.freezer?.clipOf(track)) {
          this.playNotes(track, stretches, now);
        }
      }
    }
  }

  /** An instrument for each instrument track that has a channel; a new one when the track wants another. */
  private makeInstruments(): void {
    const { engine, instruments } = this.deps;
    const tracks = this.project!.tracks.flatMap((t) => (t.kind === 'instrument' ? [t] : []));
    for (const [id, { instrument }] of this.instruments) {
      if (!tracks.some((t) => t.id === id)) {
        instrument.dispose();
        this.instruments.delete(id);
      }
    }
    for (const track of tracks) {
      const type = instruments?.forTrack(track.instrument);
      const { params, state } = 'instrumentId' in track.instrument ? track.instrument : {};
      const made = JSON.stringify([type?.id, { ...track.instrument, state: undefined }]);
      const had = this.instruments.get(track.id);
      const input = this.channels?.input(track.id);
      if (had?.made === made || !type || !input) {
        had?.instrument.restore?.(state);
        continue;
      }
      had?.instrument.dispose();
      this.instruments.set(track.id, { made, instrument: type.create(engine.context, input, params, state) });
    }
  }

  private playNotes(track: InstrumentTrack, stretches: Stretch[], now: number): void {
    const instrument = this.instruments.get(track.id)?.instrument;
    for (const { time, from, to } of instrument ? stretches : []) {
      for (const note of this.notesOf(track, from, to)) {
        const at = time + note.at - from;
        if (at >= now) {
          instrument!.play({ pitch: note.pitch, velocity: note.velocity, time: at, duration: note.duration, how: note.how });
        }
      }
    }
  }

  private async playClip(trackId: string, clip: AudioClip, stretches: Stretch[], begins: boolean, pass: Pass): Promise<void> {
    const { engine, song, store } = this.deps;
    const rate = engine.context.sampleRate;
    const { startTick, offsetSamples, lengthSamples, fadeInSamples, fadeOutSamples, gainDb, sourceId } = clip;
    try {
      const source = await this.sourceOf(sourceId, rate);
      const scale = (samples: number) => Math.round(samples * source.scale);
      const played: PlayedClip = {
        start: song.secondsAt(startTick),
        offset: scale(offsetSamples),
        length: scale(lengthSamples),
        fadeIn: scale(fadeInSamples),
        fadeOut: scale(fadeOutSamples),
      };
      for (const piece of piecesOf(played, stretches, rate, begins)) {
        const audio = await store.read(source.id, played.offset + piece.at, piece.end - piece.start);
        // dropped meanwhile
        if (pass !== this.pass) {
          return;
        }
        this.sound(trackId, pass, played, piece, audio, gainOf(gainDb));
      }
    } catch (error) {
      if (this.freezer?.lost(sourceId)) {
        this.setProject(this.project!);
        return;
      }
      if (!this.failed.has(sourceId)) {
        this.failed.add(sourceId);
        this.deps.onError(error);
      }
    }
  }

  /** A source at the rate of the context; `scale`: how many of its frames one of the original is. */
  private async sourceOf(id: string, rate: number): Promise<PlayableSource & { scale: number }> {
    let source = this.sources.get(id);
    if (!source) {
      source = this.deps.store.atRate(id, rate);
      this.sources.set(id, source);
      // it may be there the next time
      source.catch(() => this.sources.delete(id));
    }
    const found = await source;
    return { ...found, scale: found.sampleRate / found.originalRate };
  }

  private sound(trackId: string, pass: Pass, clip: PlayedClip, piece: Piece, audio: Float32Array<ArrayBuffer>[], level: number): void {
    const ctx = this.deps.engine.context;
    const input = this.channels?.input(trackId);
    const frames = audio[0]?.length ?? 0;
    // read too late: what is past is left out
    const late = Math.max(0, Math.ceil((ctx.currentTime + 0.01) * ctx.sampleRate) - piece.start);
    if (!input || frames <= late) {
      return;
    }
    let gate = pass.gains.get(trackId);
    if (!gate) {
      gate = ctx.createGain();
      gate.connect(input);
      pass.gains.set(trackId, gate);
    }
    const buffer = ctx.createBuffer(audio.length, frames, ctx.sampleRate);
    audio.forEach((samples, channel) => buffer.copyToChannel(samples, channel));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    shapeGain(gain.gain, clip, piece, ctx.sampleRate, level);
    source.connect(gain).connect(gate);
    source.onended = () => {
      pass.sources.delete(source);
      gain.disconnect();
    };
    source.start((piece.start + late) / ctx.sampleRate, late / ctx.sampleRate);
    pass.sources.add(source);
  }
}
