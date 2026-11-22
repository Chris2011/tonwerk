/**
 * Recorded strings (FluidR3_GM SoundFont, CC BY 3.0 – see NOTICE), one MP3 per note, fetched by
 * scripts/fetch-tuner-samples.mjs. A string is played from the nearest recorded note, shifted to the exact
 * pitch (playback rate), so own tunings and another concert pitch sound right too. Instruments without
 * usable recordings (violin, viola, cello, mandolin, cavaquinho, balalaika) use the computed pluck instead.
 */

/** Instrument → sample set (a folder in ./samples). */
export const SAMPLE_SETS: Record<string, string> = {
  'guitar-6': 'steel',
  'guitar-7': 'steel',
  'guitar-12': 'steel',
  ukulele: 'nylon',
  'bass-4': 'bass',
  'bass-5': 'bass',
  'banjo-4': 'banjo',
  'banjo-5': 'banjo',
};

// File URLs only; the audio is fetched when a string is first tapped.
const FILES = import.meta.glob<string>('./samples/*/*.mp3', { query: '?url', import: 'default', eager: true });

/** Set → MIDI note → file URL. */
const BANK: Record<string, Map<number, string>> = {};
for (const [path, url] of Object.entries(FILES)) {
  const [, set, midi] = /\.\/samples\/(\w+)\/(\d+)\.mp3$/.exec(path) ?? [];
  if (set && midi) {
    (BANK[set] ??= new Map()).set(Number(midi), url);
  }
}

/**
 * How far each recording is off its note, in cents (measured with Tonwerk's own pitch detection; plucked
 * strings start a little sharp and settle, these are medians of the first second). Taken out when playing,
 * so the reference is exact. test/e2e/tunerSamples.spec.ts checks every recording against this table.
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

/** The recording to play for `frequency` on `instrument`, or undefined when it has none. */
export function chooseSample(instrument: string, frequency: number, bank = BANK, offsets = OFFSETS): SampleChoice | undefined {
  const set = SAMPLE_SETS[instrument] ?? '';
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

/** Fetches and decodes a sample once; later calls reuse it. */
export function loadSample(context: BaseAudioContext, url: string): Promise<AudioBuffer> {
  let buffer = decoded.get(url);
  if (!buffer) {
    buffer = fetch(url)
      .then((response) => response.arrayBuffer())
      .then((data) => context.decodeAudioData(data));
    // A failed load may succeed later (offline at first): do not keep the rejection.
    buffer.catch(() => decoded.delete(url));
    decoded.set(url, buffer);
  }
  return buffer;
}
