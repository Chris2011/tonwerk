import { HOP, KEYS, LOWEST, RATE, type Activity } from './pieces';

/** A note heard: seconds into the sound, MIDI pitch, how clearly it sounds (0 … 1). */
export interface Heard {
  start: number;
  end: number;
  pitch: number;
  level: number;
}
export interface HowToHear {
  /** 0 … 1: with more, quiet notes are written too – and more that nobody played. */
  sensitivity: number;
  /** Shorter notes are left out (ms). */
  shortestMs: number;
  /** MIDI pitches the instrument has. */
  low: number;
  high: number;
  /** One note at a time: a voice, a bass. */
  single: boolean;
}

/** Frames a note may be unsure before it has ended (130 ms). */
const GAP = 11;
/** How sure the model is that a note still sounds. */
const SOUNDS = 0.3;
/** Quieter is silence: for the model its noise would be music, as it hears every piece at its own loudness. */
const SILENT = 0.002;
const SECONDS = HOP / RATE;
/** Semitones from a note to its overtones, the second to the eighth. */
const OVERTONES = [12, 19, 24, 28, 31, 34, 36];

/**
 * The notes in what the model heard, in the order they begin. After Basic Pitch's own note_creation.py (Spotify,
 * Apache-2.0), without its guesses at more beginnings, and without the overtones the model takes for notes: measured with
 * recorded instruments, half as many wrong notes.
 */
export function notesIn({ frames, sounding, begun, loud }: Activity, { sensitivity, shortestMs, low, high, single }: HowToHear): Heard[] {
  const begins = 0.8 - 0.5 * sensitivity;
  const clear = 0.45 - 0.3 * sensitivity;
  const besideLower = 1.05 - 0.5 * sensitivity;
  const shortest = Math.max(2, shortestMs / 1000 / SECONDS);
  const silent = Math.max(SILENT, loud.reduce((most, one) => Math.max(most, one), 0) / 200);
  const left = sounding.slice();
  const notes: Heard[] = [];
  // from the end: a note ends where the next one of its key begins
  for (let frame = frames - 2; frame >= 0; frame--) {
    for (let pitch = Math.min(high, LOWEST + KEYS - 1); pitch >= Math.max(low, LOWEST); pitch--) {
      const key = pitch - LOWEST;
      const at = (f: number) => begun[f * KEYS + key] ?? 0;
      if (at(frame) <= begins || at(frame) <= at(frame - 1) || at(frame) <= at(frame + 1)) {
        continue;
      }
      let [end, unsure] = [frame + 1, 0];
      for (; end < frames && unsure < GAP; end++) {
        unsure = left[end * KEYS + key]! < SOUNDS ? unsure + 1 : 0;
      }
      end -= unsure;
      if (end - frame < shortest || !loud.subarray(frame, frame + GAP).some((one) => one > silent)) {
        continue;
      }
      let level = 0;
      for (let f = frame; f < end; f++) {
        level += sounding[f * KEYS + key]!;
        // what is right beside a note is its own sound
        left.fill(0, f * KEYS + Math.max(0, key - 1), f * KEYS + Math.min(KEYS, key + 2));
      }
      notes.push({ start: frame * SECONDS, end: end * SECONDS, pitch, level: level / (end - frame) });
    }
  }
  notes.reverse();
  const isOvertone = (note: Heard) =>
    notes.some(
      (lower) =>
        OVERTONES.includes(note.pitch - lower.pitch) &&
        lower.start < note.start + 0.05 &&
        lower.end > note.start + 0.05 &&
        note.level < besideLower * lower.level,
    );
  const heard = notes.filter((note) => note.level >= clear && !isOvertone(note));
  return single ? oneAtATime(heard) : heard;
}

/** The clearest of notes that begin together, each until the next one. */
function oneAtATime(notes: readonly Heard[]): Heard[] {
  const line: Heard[] = [];
  for (const note of notes) {
    const before = line.at(-1);
    if (before && note.start - before.start < 0.06) {
      if (note.level > before.level) {
        line[line.length - 1] = { ...note };
      }
      continue;
    }
    if (before) {
      before.end = Math.min(before.end, note.start);
    }
    line.push({ ...note });
  }
  return line;
}
