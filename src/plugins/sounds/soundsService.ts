import { levelGain, type ServiceMap } from '@/plugin-api';
import { chooseSample, loadSample, type SampleSet } from './sampleSets';

type Engine = ServiceMap['audio']['engine'];

/** Instruments with recordings → their sample set. */
const SETS_OF = { piano: 'piano', guitar: 'steel', ukulele: 'nylon', bass: 'bass', banjo: 'banjo' } as const satisfies Record<
  string,
  SampleSet
>;
export type SoundInstrument = keyof typeof SETS_OF;
export const INSTRUMENTS = Object.keys(SETS_OF) as SoundInstrument[];

export interface PlayOptions {
  /** Audio clock time to start at (default: now). */
  at?: number;
  /** How long the note rings before it fades (seconds, default 1.5). */
  duration?: number;
  /** Concert pitch (Hz of A4, default 440) – a tuner may use another. */
  a4?: number;
  /** A plain tone when a recording cannot be played (default true); false plays nothing then. */
  fallback?: boolean;
}

/** Real instrument sounds for every plugin: `ctx.services.get('sounds')`. */
export interface SoundsService {
  /**
   * Plays one note, or a chord (several notes at once), all levelled to the same loudness. Resolves once it
   * started: true when recordings play, false when they could not (offline …) and the fallback (or nothing) did.
   */
  play(instrument: SoundInstrument, notes: number | number[], options?: PlayOptions): Promise<boolean>;
  /** Loads the recordings for these notes ahead, so the first tap sounds at once. */
  preload(instrument: SoundInstrument, notes: number[]): Promise<void>;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    sounds: SoundsService;
  }
}

const FADE_S = 0.25;
/** Loudness per decoded recording, measured once. */
const gains = new WeakMap<AudioBuffer, number>();
const frequencyOf = (midi: number, a4: number) => a4 * 2 ** ((midi - 69) / 12);

export function createSoundsService(engine: Engine): SoundsService {
  /** Level, then a fast limiter as a safety net, then the master bus. */
  function output(gain: number): GainNode {
    const ctx = engine.context;
    const level = new GainNode(ctx, { gain });
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
    level.connect(limiter).connect(engine.master);
    return level;
  }

  async function playOne(set: SampleSet, frequency: number, at: number, duration: number, share: number): Promise<boolean> {
    const ctx = engine.context;
    const sample = chooseSample(set, frequency);
    if (!sample) {
      return false;
    }
    const buffer = await loadSample(ctx, sample.url);
    let gain = gains.get(buffer);
    if (gain === undefined) {
      gain = levelGain(buffer.getChannelData(0), buffer.sampleRate);
      gains.set(buffer, gain);
    }
    const level = output(gain * share);
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: sample.rate });
    source.connect(level);
    level.gain.setTargetAtTime(0, at + duration, FADE_S);
    source.start(at);
    source.stop(at + duration + FADE_S * 4);
    return true;
  }

  /** A plain triangle tone – so a tap always sounds, even offline. */
  function plain(frequency: number, at: number, duration: number, share: number): void {
    const ctx = engine.context;
    const level = output(0.3 * share);
    const osc = new OscillatorNode(ctx, { type: 'triangle', frequency });
    osc.connect(level);
    level.gain.setTargetAtTime(0, at + duration, FADE_S);
    osc.start(at);
    osc.stop(at + duration + FADE_S * 4);
  }

  return {
    async play(instrument, notes, { at, duration = 1.5, a4 = 440, fallback = true } = {}) {
      await engine.resume();
      const chord = [notes].flat();
      const start = at ?? engine.context.currentTime;
      // A chord is not louder than one note.
      const share = 1 / Math.sqrt(chord.length);
      const played = await Promise.all(
        chord.map((midi) => playOne(SETS_OF[instrument], frequencyOf(midi, a4), start, duration, share).catch(() => false)),
      );
      const recorded = played.every(Boolean);
      if (!recorded && fallback) {
        chord.forEach((midi, i) => !played[i] && plain(frequencyOf(midi, a4), start, duration, share));
      }
      return recorded;
    },
    async preload(instrument, notes) {
      const urls = new Set(
        notes.map((midi) => chooseSample(SETS_OF[instrument], frequencyOf(midi, 440))?.url).filter((u) => u !== undefined),
      );
      await Promise.allSettled([...urls].map((url) => loadSample(engine.context, url)));
    },
  };
}
