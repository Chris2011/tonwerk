/**
 * Recorded instruments (FluidR3_GM SoundFont, CC BY 3.0 – see NOTICE), one MP3 per few notes, fetched by
 * scripts/fetch-sound-samples.mjs. A note is played from the nearest recording, shifted to its pitch
 * (playback rate) – a few semitones are inaudible as a shift.
 */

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

export interface SampleChoice {
  url: string;
  /** Playback rate that turns the recording into the wanted note. */
  rate: number;
}

/** The recording to play `midi` on `set` with, or undefined when the set has none. */
export function chooseSample(set: string, midi: number, bank = BANK): SampleChoice | undefined {
  const notes = bank[set];
  if (!notes?.size) {
    return undefined;
  }
  let best = -1;
  for (const recorded of notes.keys()) {
    if (best < 0 || Math.abs(recorded - midi) < Math.abs(best - midi)) {
      best = recorded;
    }
  }
  return { url: notes.get(best)!, rate: 2 ** ((midi - best) / 12) };
}

const decoded = new Map<string, Promise<AudioBuffer>>();

/** Fetches and decodes a recording once; later calls reuse it. */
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
