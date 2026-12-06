/** A note or a chord heard, on the audio clock (s) – when it was struck. */
export type Heard = { kind: 'note'; time: number; pitch: number } | { kind: 'chord'; time: number; pitchClasses: number[] };

type Onset = { time: number };
type PitchFrame = { time: number; frequency: number | null; clarity: number };
type ChromaFrame = { time: number; chroma: number[] };
/** The triad a chroma shows, or null (the `analysis` service's `recognizeChord`). */
type RecognizeChord = (chroma: number[]) => { root: number; quality: string } | null;

/** A single string rings this clearly; a chord's pitch is less clear (measured with generated strums). */
export const NOTE_CLARITY = 0.95;
/**
 * Below the guitar's low E (half a semitone of slack) a pitch is a chord's common undertone, not a string.
 * shortcut: standard tuning only – a single low D in drop D counts as a chord; take the track's tuning once the view
 * passes it to the adapter.
 */
export const LOWEST_NOTE = 40 - 0.5;
/** The bass goes down to the low B of a five-string (B0); it plays single notes, so no undertone to tell apart. */
export const LOWEST_BASS_NOTE = 23 - 0.5;
/** Pitch windows after an onset that may show the note: right at the attack the pitch is not clear yet. */
const PITCH_TRIES = 2;
/** A window may start this much before the onset: the attack is still in it, the note before hardly. */
const PITCH_SLACK_S = 0.01;
/** The chroma window is long (about 170 ms): a quarter of it may still hold the sound before the strum. */
const CHROMA_SLACK_SHARE = 0.25;

const QUALITY: Record<string, number[]> = { major: [0, 4, 7], minor: [0, 3, 7] };
const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/**
 * Turns what the analysis hears into notes and chords (ADR-005): every onset is one event at its time. The first pitch
 * windows after it tell which: a clear pitch in the guitar's range is a note; otherwise the first chroma window after
 * it names the chord. A new onset before that drops the old one (too short to tell).
 *
 * Without `recognizeChord` (the bass) it hears single notes only: an onset without a clear pitch is dropped.
 *
 * shortcut: one pitch at a time – a note struck while another still rings reads as a chord (test/unit/playGuitar.test.ts);
 * polyphonic detection (an ML model, ADR-005) would tell them apart.
 */
export function createGuitarListener({
  pitchWindowS,
  chromaWindowS,
  recognizeChord,
  lowestNote = LOWEST_NOTE,
  heard,
}: {
  /** Length of the pitch and chroma analysis windows, s. */
  pitchWindowS: number;
  chromaWindowS: number;
  /** Chords from the chroma; without it, notes only. */
  recognizeChord?: RecognizeChord;
  /** The lowest pitch (MIDI, with slack) that is a note. */
  lowestNote?: number;
  heard: (event: Heard) => void;
}) {
  let pending: { time: number; tries: number; unclear: boolean; chord?: number[] | null } | undefined;

  function decide(): void {
    if (pending?.unclear && (!recognizeChord || pending.chord !== undefined)) {
      if (pending.chord) {
        heard({ kind: 'chord', time: pending.time, pitchClasses: pending.chord });
      }
      pending = undefined;
    }
  }

  return {
    onset({ time }: Onset): void {
      pending = { time, tries: 0, unclear: false };
    },
    pitch({ time, frequency, clarity }: PitchFrame): void {
      if (!pending || pending.unclear || time - pitchWindowS < pending.time - PITCH_SLACK_S) {
        return;
      }
      const midi = frequency === null ? -Infinity : midiOf(frequency);
      if (clarity >= NOTE_CLARITY && midi >= lowestNote) {
        heard({ kind: 'note', time: pending.time, pitch: Math.round(midi) });
        pending = undefined;
        return;
      }
      pending.unclear = ++pending.tries >= PITCH_TRIES;
      decide();
    },
    chroma({ time, chroma }: ChromaFrame): void {
      if (
        !recognizeChord ||
        !pending ||
        pending.chord !== undefined ||
        time - chromaWindowS < pending.time - chromaWindowS * CHROMA_SLACK_SHARE
      ) {
        return;
      }
      const chord = recognizeChord(chroma);
      pending.chord = chord ? (QUALITY[chord.quality] ?? []).map((step) => (chord.root + step) % 12) : null;
      decide();
    },
  };
}
