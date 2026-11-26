import type { ServiceMap } from '@/plugin-api';
import { chooseSample, loadSample } from './sampleSets';

type Engine = ServiceMap['audio']['engine'];

/** Instruments with recordings. */
export const INSTRUMENTS = ['piano'] as const;
export type SoundInstrument = (typeof INSTRUMENTS)[number];

export interface PlayOptions {
  /** Audio clock time to start at (default: now). */
  at?: number;
  /** How long the note rings before it fades (seconds, default 1.5). */
  duration?: number;
}

/** Real instrument sounds for every plugin: `ctx.services.get('sounds')`. */
export interface SoundsService {
  /** Plays one note, or a chord (several notes at once). Resolves once it started. */
  play(instrument: SoundInstrument, notes: number | number[], options?: PlayOptions): Promise<void>;
  /** Loads the recordings for these notes ahead, so the first tap sounds at once. */
  preload(instrument: SoundInstrument, notes: number[]): Promise<void>;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    sounds: SoundsService;
  }
}

/** Loudness per note; a chord is not louder than one note. */
const LEVEL = 0.6;
const FADE_S = 0.25;

export function createSoundsService(engine: Engine): SoundsService {
  async function playOne(instrument: SoundInstrument, midi: number, at: number, duration: number, gain: number): Promise<void> {
    const ctx = engine.context;
    const level = new GainNode(ctx, { gain });
    level.connect(engine.master);
    const sample = chooseSample(instrument, midi);
    try {
      const source = new AudioBufferSourceNode(ctx, { buffer: await loadSample(ctx, sample!.url), playbackRate: sample!.rate });
      source.connect(level);
      source.start(at);
      source.stop(at + duration + FADE_S * 4);
    } catch {
      // No recording (offline, unknown instrument): a plain tone, so a tap always sounds.
      const osc = new OscillatorNode(ctx, { type: 'triangle', frequency: 440 * 2 ** ((midi - 69) / 12) });
      level.gain.setValueAtTime(gain * 0.5, at);
      osc.connect(level);
      osc.start(at);
      osc.stop(at + duration + FADE_S * 4);
    }
    level.gain.setTargetAtTime(0, at + duration, FADE_S);
  }

  return {
    async play(instrument, notes, { at, duration = 1.5 } = {}) {
      await engine.resume();
      const chord = [notes].flat();
      const start = at ?? engine.context.currentTime;
      await Promise.all(chord.map((midi) => playOne(instrument, midi, start, duration, LEVEL / Math.sqrt(chord.length))));
    },
    async preload(instrument, notes) {
      const urls = new Set(notes.map((midi) => chooseSample(instrument, midi)?.url).filter((u) => u !== undefined));
      await Promise.allSettled([...urls].map((url) => loadSample(engine.context, url)));
    },
  };
}
