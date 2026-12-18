/**
 * Recorded instruments (FluidR3_GM SoundFont, CC BY 3.0 – see NOTICE and samples/README.md), one MP3 per note
 * or per few notes, fetched by scripts/fetch-sound-samples.mjs. A note is played from the nearest recording,
 * shifted to the exact pitch (playback rate), so other notes, own tunings and another concert pitch sound right.
 */

/** The sets (folders in ./samples). */
export const SETS = ['piano', 'steel', 'nylon', 'bass', 'banjo'] as const;
export type SampleSet = (typeof SETS)[number];

// File URLs only; the audio is fetched when a note is first played (or preloaded).
const FILES = import.meta.glob<string>('./samples/*/*.mp3', { query: '?url', import: 'default', eager: true });

/** Set → MIDI note → file URL. */
export const BANK: Record<string, Map<number, string>> = {};
for (const [path, url] of Object.entries(FILES)) {
  const [, set, midi] = /\.\/samples\/(\w+)\/(\d+)\.mp3$/.exec(path) ?? [];
  if (set && midi) {
    (BANK[set] ??= new Map()).set(Number(midi), url);
  }
}

/**
 * How far each string recording is off its note, in cents (measured with Tonwerk's own pitch detection; plucked
 * strings start a little sharp and settle, these are medians of the first second). Taken out when playing, so a
 * tuner's reference tone is exact. test/e2e/soundSamples.spec.ts checks every recording against this table.
 * The piano is in tune as recorded.
 */
export const OFFSETS: Record<string, Record<number, number>> = {
  steel: {
    35: 3.1,
    38: 2.5,
    39: 2.5,
    40: 2.4,
    43: 1.4,
    44: 2.2,
    45: 2.2,
    47: 2.2,
    49: 1.4,
    50: 1.3,
    52: 0.8,
    54: 0.8,
    55: 0.6,
    56: 0.6,
    57: 0.6,
    58: 0.4,
    59: 1.3,
    62: 1.1,
    63: 1.5,
    64: 1.2,
    67: 0.6,
  },
  nylon: { 60: 1, 64: -1.4, 67: -1.6, 69: -0.6 },
  bass: { 23: 5.8, 28: 4.8, 33: 1.9, 38: -0.6, 43: 0.1 },
  banjo: { 48: 5.6, 50: 5.7, 55: 4.1, 59: 0.5, 62: 0.3, 67: 0.6, 69: 0.5 },
};

export interface SampleChoice {
  url: string;
  /** Recorded note. */
  midi: number;
  /** How far the recording is off its note (cents). */
  offset: number;
  /** Playback rate that turns the recording into the wanted frequency. */
  rate: number;
}

const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** The recording to play `frequency` (Hz) on `set` with, or undefined when the set has none. */
export function chooseSample(set: string, frequency: number, bank = BANK, offsets = OFFSETS): SampleChoice | undefined {
  const notes = bank[set];
  if (!notes?.size) {
    return undefined;
  }
  const wanted = 69 + 12 * Math.log2(frequency / 440);
  let best = -1;
  for (const midi of notes.keys()) {
    if (best < 0 || Math.abs(midi - wanted) < Math.abs(best - wanted)) {
      best = midi;
    }
  }
  const offset = offsets[set]?.[best] ?? 0;
  return { url: notes.get(best)!, midi: best, offset, rate: frequency / (frequencyOf(best) * 2 ** (offset / 1200)) };
}

const decoded = new Map<string, Promise<AudioBuffer>>();
const ready = new Map<string, AudioBuffer>();

/** A recording that is loaded already, at once. */
export const readySample = (url: string): AudioBuffer | undefined => ready.get(url);

/** Fetches and decodes a recording once; later calls reuse it. */
export function loadSample(context: BaseAudioContext, url: string): Promise<AudioBuffer> {
  let buffer = decoded.get(url);
  if (!buffer) {
    buffer = fetch(url)
      .then((response) => response.arrayBuffer())
      .then((data) => context.decodeAudioData(data));
    // A failed load may succeed later (offline at first): do not keep the rejection.
    buffer.then(
      (audio) => ready.set(url, audio),
      () => decoded.delete(url),
    );
    decoded.set(url, buffer);
  }
  return buffer;
}
