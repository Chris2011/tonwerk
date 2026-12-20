import { chordTones } from './voicings';

/**
 * Short phrases written as steps, played over any chords: what loops and the band are made of. A line has a character a
 * step (a sixteenth note): `x` the chord or drum, `X` accented, `o` soft; `1`–`4` a note of the chord from the bottom up,
 * `a` the note that leads to the next chord; `-` the one before goes on, `.` rest.
 */
export interface PhraseNote {
  tick: number;
  durationTicks: number;
  pitch: number;
  velocity: number;
}
/** How chords lie under the fingers: a bass, a hand on the keys, higher for a pad, a strummed or picked guitar. */
export type Voice = 'bass' | 'keys' | 'pad' | 'guitar';

/** Ticks a step, at 960 a quarter note. */
export const STEP_TICKS = 240;
const LOUD: Readonly<Record<string, number>> = { X: 115, x: 92, o: 62 };
/** The beats of single notes are a little louder. */
const [ON_BEAT, OFF_BEAT] = [94, 80];
/** Strings of a strummed chord sound this long one after the other. */
const STRUM_TICKS = 14;

const mod12 = (pc: number) => ((pc % 12) + 12) % 12;
/** The lowest note of a pitch class from `low` on. */
const from = (low: number, pc: number) => low + mod12(pc - low);

/** The notes of a chord for a voice: those of `1`–`4`, and all it plays at once for `x`; undefined for no chord. */
export function voiced(voice: Voice, symbol: string): { single: number[]; all: number[] } | undefined {
  const chord = symbol ? chordTones(symbol) : undefined;
  if (!chord) {
    return undefined;
  }
  const above = chord.tones.map((pc) => mod12(pc - chord.root));
  const third = [4, 3, 5, 2].find((i) => above.includes(i)) ?? 7;
  const fifth = [7, 6, 8].find((i) => above.includes(i)) ?? 7;
  const seventh = [10, 11].find((i) => above.includes(i));
  if (voice === 'bass') {
    const r = from(31, chord.bass);
    // over another bass note the root stands in for the fifth
    const top = chord.bass === chord.root ? r + fifth : from(r, chord.root);
    return { single: [r, from(r, chord.root + third), top, r + 12], all: [r] };
  }
  if (voice === 'guitar') {
    const r = from(43, chord.root);
    return {
      single: [r, r + fifth, r + 12, r + 12 + third],
      all: [r, r + fifth, r + 12, r + 12 + third, r + 12 + (seventh ?? fifth)],
    };
  }
  // a hand that stays where it is: the notes of the chord nearest to each other
  const all = [...new Set(chord.tones.slice(0, 5).map((pc) => from(voice === 'keys' ? 55 : 60, pc)))].sort((a, b) => a - b);
  return { single: [...all.slice(0, 3), all[0]! + 12], all };
}

interface Stretch {
  /** Steps it goes on for. */
  steps: number;
  /** Steps a bar; a line longer or shorter than that is cut or begins again. Default 16 (4/4). */
  perBar?: number;
}
/** The character of a line at a step of a stretch of bars; a line may be several bars long. */
function charAt(line: string, step: number, perBar: number): string {
  const bars = Math.max(1, Math.round(line.length / 16));
  return line[((Math.floor(step / perBar) % bars) * 16 + ((step % perBar) % 16)) % line.length]!;
}

/** A line of a drum (General MIDI note). */
export function drumLine(line: string, pitch: number, { steps, perBar = 16 }: Stretch): PhraseNote[] {
  return Array.from({ length: steps }, (_, step) => step).flatMap((step) => {
    const velocity = LOUD[charAt(line, step, perBar)];
    return velocity ? [{ tick: step * STEP_TICKS, durationTicks: STEP_TICKS, pitch, velocity }] : [];
  });
}

/**
 * A line played over the chords of the song: `chordAt` names the one at a tick of the phrase. A note held when the chord
 * changes is played again in the new one; where there is no chord there is nothing to play.
 */
export function chordLine(
  line: string,
  voice: Voice,
  chordAt: (tick: number) => string,
  { steps, perBar = 16, strum = false }: Stretch & { strum?: boolean },
): PhraseNote[] {
  const notes: PhraseNote[] = [];
  let sounding: { char: string; chord: string; notes: PhraseNote[] } | undefined;
  for (let step = 0; step < steps; step++) {
    const tick = step * STEP_TICKS;
    const chord = chordAt(tick);
    let char = charAt(line, step, perBar);
    if (char === '-' && sounding) {
      if (sounding.chord === chord) {
        sounding.notes.forEach((n) => (n.durationTicks += STEP_TICKS));
        continue;
      }
      // what led to the chord has arrived
      char = sounding.char === 'a' ? '1' : sounding.char;
    }
    const hand = char === '.' || char === '-' ? undefined : voiced(voice, chord);
    if (!hand) {
      sounding = undefined;
      continue;
    }
    const next = voiced(voice, chordAt(tick + (perBar - (step % perBar)) * STEP_TICKS));
    const pitches = char in LOUD ? hand.all : char === 'a' ? [(next ?? hand).single[0]! - 1] : [hand.single[Number(char) - 1]!];
    const played = pitches.map((pitch, i) => {
      const late = strum && char in LOUD ? i * STRUM_TICKS : 0;
      return {
        tick: tick + late,
        durationTicks: STEP_TICKS - late,
        pitch,
        velocity: LOUD[char] ?? (step % 4 ? OFF_BEAT : ON_BEAT),
      };
    });
    notes.push(...played);
    sounding = { char, chord, notes: played };
  }
  return notes;
}
