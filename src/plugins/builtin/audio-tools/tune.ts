import { createPitchDetector } from '@/plugin-api';

/** A sung note: frames `from` to `to` (exclusive) of the pitch track, and its pitch (MIDI, with cents). */
export interface SungNote {
  from: number;
  to: number;
  midi: number;
}

/**
 * How a note is changed: `move` semitones from the nearest one, `straighten` 0 … 1 of its drift and vibrato taken out,
 * `length` times as long.
 */
export interface NoteEdit {
  move?: number;
  straighten?: number;
  length?: number;
}

/** A pitch every 10 ms. */
export const hopOf = (rate: number): number => Math.round(rate / 100);
/** A pitch further than this (semitones) from the one before begins a new note. */
const JUMP = 0.7;
/** Shorter than this many frames is no note. */
const SHORTEST = 5;
/** Quieter than this is no note. */
const QUIET = 10 ** (-45 / 20);

const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/**
 * The pitch of a voice every 10 ms (MIDI with cents), `null` where it is quiet or no pitch is heard.
 * shortcut: runs where it is called, about 70 ms a second of audio – a worker when long takes stall the page.
 */
export function pitchTrack(mono: Float32Array, rate: number): (number | null)[] {
  const hop = hopOf(rate);
  // about 43 ms: two periods of a low voice
  const size = 2 ** Math.round(Math.log2(rate * 0.043));
  const detect = createPitchDetector(size, rate, { minFrequency: 70, maxFrequency: 1000 });
  const track: (number | null)[] = [];
  for (let at = 0; at < mono.length; at += hop) {
    const start = Math.max(0, Math.min(mono.length - size, at - size / 2));
    const window = mono.subarray(start, start + size);
    const rms = Math.sqrt(window.reduce((sum, v) => sum + v * v, 0) / size);
    const pitch = rms >= QUIET ? detect(window) : null;
    track.push(pitch && pitch.clarity >= 0.8 ? midiOf(pitch.frequency) : null);
  }
  return track;
}

/** The notes in a pitch track: runs of pitch without a jump, each with its middle pitch (the median). */
export function notesOf(track: readonly (number | null)[]): SungNote[] {
  const notes: SungNote[] = [];
  let from = -1;
  const close = (to: number) => {
    if (from >= 0 && to - from >= SHORTEST) {
      const sorted = (track.slice(from, to) as number[]).sort((a, b) => a - b);
      notes.push({ from, to, midi: sorted[sorted.length >> 1]! });
    }
    from = -1;
  };
  track.forEach((midi, i) => {
    const before = track[i - 1];
    if (midi === null || (before != null && Math.abs(midi - before) > JUMP)) {
      close(i);
    }
    if (midi !== null && from < 0) {
      from = i;
    }
  });
  close(track.length);
  return notes;
}

/**
 * How far each frame goes (semitones). A note goes `amount` of the way to the nearest semitone (plus its `move`), and
 * its drift and vibrato around its pitch go out by `straighten`; between notes nothing changes.
 */
export function shiftsOf(
  track: readonly (number | null)[],
  notes: readonly SungNote[],
  amount: number,
  edits: readonly NoteEdit[] = [],
): Float32Array {
  const shifts = new Float32Array(track.length);
  notes.forEach((note, n) => {
    const { move = 0, straighten = amount } = edits[n] ?? {};
    const target = Math.round(note.midi) + move;
    for (let i = note.from; i < note.to; i++) {
      shifts[i] = amount * (target - note.midi) + straighten * (note.midi - (track[i] ?? note.midi));
    }
  });
  return shifts;
}

/** A pause shorter than this (frames) is not drawn out when the note before it gets shorter: silence fills the gap. */
const PAUSE = 4;
/** The last frames before a note stay as they are: its consonant, and the start of the tone. */
const ONSET = 10;

/** Up to where each note can last (frames): into the pause after it, not into what belongs to the next note. */
export const endsOf = (notes: readonly SungNote[], frames: number): number[] =>
  notes.map((note, n) => (notes[n + 1] ? Math.max(note.to, notes[n + 1]!.from - ONSET) : frames));

/**
 * Where the sound at a time comes from (both in frames; `null`: silence), with the notes made longer or shorter. The
 * pause after a note gives or takes the time, so every note still begins when it was sung; a note grows up to the
 * next one at most.
 */
export function sourceOf(notes: readonly SungNote[], edits: readonly NoteEdit[], frames: number): (at: number) => number | null {
  const ends = endsOf(notes, frames);
  const pieces = notes.flatMap((note, n) => {
    const { length = 1 } = edits[n] ?? {};
    const next = ends[n]!;
    const end = Math.min(next, note.from + (note.to - note.from) * length);
    return end === note.to ? [] : [{ ...note, end, next }];
  });
  return (at) => {
    const piece = pieces.find((p) => at >= p.from && at < p.next);
    if (!piece) {
      return at;
    }
    const { from, to, end, next } = piece;
    if (at < end) {
      return from + ((at - from) * (to - from)) / (end - from);
    }
    return end < to && next - to < PAUSE ? null : to + ((at - end) * (next - to)) / (next - end);
  };
}

/**
 * Audio with its pitch moved by `shifts` (semitones, one a frame of the pitch track), its length kept (PSOLA): grains
 * of two periods, taken a period apart and laid down closer together (higher) or further apart (lower), so the voice
 * keeps its colour. With `source` (see `sourceOf`) grains come again or are left out, so notes last longer or shorter.
 * Where nothing changes the grains go back where they came from and the audio stays as it was.
 * shortcut: the marks are a period apart, not on the voice's pulses – fine for a clean voice; pulse marks if it is rough.
 */
export function shiftPitch(
  input: Float32Array,
  rate: number,
  track: readonly (number | null)[],
  shifts: Float32Array,
  source: (at: number) => number | null = (at) => at,
): Float32Array {
  const hop = hopOf(rate);
  const frame = (at: number) => Math.min(track.length - 1, Math.max(0, Math.round(at / hop)));
  // a period at a sample: the voice's where it sings, 10 ms elsewhere
  const period = (at: number) => {
    const midi = track[frame(at)];
    return midi == null ? hop : rate / (440 * 2 ** ((midi - 69) / 12));
  };
  const marks: number[] = [];
  for (let at = 0; at < input.length; at += period(at)) {
    marks.push(at);
  }
  const out = new Float32Array(input.length);
  const weight = new Float32Array(input.length);
  let k = 0;
  for (let at = 0; at < input.length;) {
    const now = at / hop;
    const there = source(now);
    const silent = there === null;
    // in silence `from` waits where the grains left off
    const from = silent ? marks[k]! : there === now ? at : there * hop;
    while (k + 1 < marks.length && Math.abs(marks[k + 1]! - from) <= Math.abs(marks[k]! - from)) {
      k++;
    }
    const ratio = silent ? 1 : 2 ** ((shifts[frame(from)] ?? 0) / 12);
    if (ratio === 1 && there === now) {
      // nothing changes here: back on the marks, so the grains add up to the audio itself
      at = marks[k]!;
    }
    // silence is laid down in grains too: the sound before and after it fades
    const size = silent ? hop : Math.round(period(marks[k]!));
    for (let i = -size; i <= size; i++) {
      const w = 0.5 + 0.5 * Math.cos((Math.PI * i) / size);
      const to = Math.round(at) + i;
      const taken = Math.round(marks[k]!) + i;
      if (to >= 0 && to < input.length && taken >= 0 && taken < input.length) {
        out[to]! += silent ? 0 : input[taken]! * w;
        weight[to]! += w;
      }
    }
    at += silent ? hop : period(from) / ratio;
  }
  return out.map((v, i) => (weight[i]! > 1e-3 ? v / weight[i]! : 0));
}
