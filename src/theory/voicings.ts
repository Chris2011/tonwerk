import { parseChord, triadOf } from './chordSymbols';

/**
 * Chord tones and voicings for fretted instruments, generated – no chord tables. A voicing is one fret per string
 * (null = not played), in the tuning's string order.
 */

/** Semitones above the root of each triad. */
const TRIADS: Record<ReturnType<typeof triadOf>, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  power: [0, 7],
};
/** Tones a suffix adds, by the extension written in it ("maj7", "9", "add9", "b9" …). */
const ADDED: [RegExp, number[]][] = [
  [/6\/9|69/, [9, 2]],
  [/(?<!add|\d)6/, [9]],
  [/(?:maj|M|Δ)(7|9|11|13)/, [11]],
  [/(?<!maj|M|Δ|add|[#♯b♭])(7|9|11|13)/, [10]],
  [/(?<!add|[#♯b♭])(9|11|13)/, [2]],
  [/(?<!add|[#♯b♭])(11|13)/, [5]],
  [/(?<!add|[#♯b♭])13/, [9]],
  [/add(2|9)/, [2]],
  [/add(4|11)/, [5]],
  [/[b♭]9/, [1]],
  [/[#♯]9/, [3]],
  [/[#♯]11/, [6]],
  [/[b♭]13/, [8]],
];

export interface ChordTones {
  /** Pitch class of the root (0 = C). */
  root: number;
  /** Pitch class that must sound lowest: the slash bass, else the root. */
  bass: number;
  /** Every pitch class of the chord. */
  tones: number[];
  /** The ones a voicing must have – all but the fifth (and the eleventh of a 13th chord), which may be left out. */
  required: number[];
}

/** The tones of a chord symbol: "Am7" → A, C, E, G; undefined when the text is no chord. */
export function chordTones(text: string): ChordTones | undefined {
  const chord = parseChord(text);
  if (!chord) {
    return undefined;
  }
  const { suffix, root } = chord;
  const intervals = new Set(TRIADS[triadOf(suffix)]);
  if (/dim7|°7/.test(suffix)) {
    intervals.add(9);
  } else if (/ø|m7?b5|m7?♭5/.test(suffix)) {
    intervals.add(10);
  } else {
    ADDED.filter(([pattern]) => pattern.test(suffix)).forEach(([, tones]) => tones.forEach((tone) => intervals.add(tone)));
  }
  // altered fifths replace the plain one
  if (/[b♭]5/.test(suffix)) {
    intervals.delete(7);
    intervals.add(6);
  }
  if (/[#♯]5/.test(suffix)) {
    intervals.delete(7);
    intervals.add(8);
  }
  const optional = new Set([7, ...(intervals.has(9) && intervals.has(10) ? [5] : [])]);
  const pc = (interval: number) => (root + interval) % 12;
  const tones = [...intervals].map(pc);
  return {
    root,
    bass: chord.bass ?? root,
    tones,
    required: [...intervals].filter((i) => !optional.has(i) || intervals.size <= 2).map(pc),
  };
}

export interface Voicing {
  /** One fret per string in the tuning's order; null = the string is not played. */
  frets: (number | null)[];
  /** The lowest fretted fret – where a diagram starts (1 for shapes near the nut). */
  baseFret: number;
}

/** How far fingers reach: from the lowest to the highest fretted note, in frets. */
const SPAN = 4;
const MAX_FINGERS = 4;
const MAX_FRET = 12;

/** Fingers a voicing needs: one per fretted note, but notes on the lowest fret share one (a barre) – unless an open string lies under it. */
function fingers(frets: (number | null)[]): number {
  const fretted = frets.filter((f): f is number => !!f);
  const lowest = Math.min(...fretted);
  const barred = frets.flatMap((f, i) => (f === lowest ? [i] : []));
  const underBarre = frets.slice(barred[0], barred.at(-1)! + 1);
  return underBarre.includes(0) ? fretted.length : fretted.length - Math.max(0, barred.length - 1);
}

/** Lower is easier: near the nut, open strings (not between fretted ones), few fingers, every string played. */
function cost(frets: (number | null)[]): number {
  const fretted = frets.filter((f): f is number => !!f);
  const low = fretted.length ? Math.min(...fretted) : 0;
  const high = fretted.length ? Math.max(...fretted) : 0;
  const muted = frets.filter((f) => f === null).length;
  const open = frets.filter((f) => f === 0).length;
  // an open string between fretted ones needs fingers that arch over it
  const firstFretted = frets.findIndex((f) => !!f);
  const lastFretted = frets.length - 1 - [...frets].reverse().findIndex((f) => !!f);
  const archedOver = firstFretted < 0 ? 0 : frets.filter((f, i) => f === 0 && i > firstFretted && i < lastFretted).length;
  return low * 2 + (high - low) + fingers(frets) + muted * 1.5 - open * 0.5 + archedOver * 1.5;
}

/**
 * Playable voicings of a chord on a fretted instrument, easiest first: every played note is a chord tone, all required
 * tones sound, the lowest note is the bass (not for re-entrant tunings like the ukulele, whose lowest string is not the
 * lowest note; they play every string), strings left out only on the bass side, at most four fingers within four frets. Only the easiest per
 * position is kept, so the list shows different places on the neck.
 */
export function voicings(text: string, strings: readonly number[], limit = 6): Voicing[] {
  const chord = chordTones(text);
  if (!chord) {
    return [];
  }
  const ascending = strings.every((s, i) => i === 0 || s > strings[i - 1]!);
  // re-entrant tunings are strummed on all strings
  const minPlayed = ascending ? Math.min(strings.length, Math.max(3, strings.length - 2)) : strings.length;
  const found = new Map<string, { frets: (number | null)[]; cost: number }>();

  for (let base = 1; base <= MAX_FRET - SPAN + 1; base++) {
    // per string: not played, a fret in the window that sounds a chord tone, or open – near the nut only
    const window = [...(base === 1 ? [0] : []), ...Array.from({ length: SPAN }, (_, i) => base + i)];
    const choices = strings.map((open) => [null, ...window.filter((fret) => chord.tones.includes((open + fret) % 12))]);
    const frets: (number | null)[] = [];
    const walk = (string: number): void => {
      if (string === strings.length) {
        consider([...frets]);
        return;
      }
      for (const fret of choices[string]!) {
        // strings are left out only below the first played one
        if (fret === null && frets.some((f) => f !== null)) {
          continue;
        }
        frets.push(fret);
        walk(string + 1);
        frets.pop();
      }
    };
    walk(0);
  }

  function consider(frets: (number | null)[]): void {
    const played = frets.flatMap((fret, i) => (fret === null ? [] : [strings[i]! + fret]));
    if (played.length < minPlayed || fingers(frets) > MAX_FINGERS) {
      return;
    }
    const fretted = frets.filter((f): f is number => !!f);
    if (fretted.length && Math.max(...fretted) - Math.min(...fretted) >= SPAN) {
      return;
    }
    const pcs = new Set(played.map((note) => note % 12));
    if (!chord!.required.every((tone) => pcs.has(tone)) || (ascending && Math.min(...played) % 12 !== chord!.bass)) {
      return;
    }
    const key = frets.join();
    const entry = { frets, cost: cost(frets) };
    if (!found.has(key)) {
      found.set(key, entry);
    }
  }

  const byPosition = new Map<number, { frets: (number | null)[]; cost: number }>();
  for (const entry of found.values()) {
    const fretted = entry.frets.filter((f): f is number => !!f);
    const position = fretted.length ? Math.min(...fretted) : 0;
    const best = byPosition.get(position);
    if (!best || entry.cost < best.cost) {
      byPosition.set(position, entry);
    }
  }
  return [...byPosition.values()]
    .sort((a, b) => a.cost - b.cost)
    .slice(0, limit)
    .map(({ frets }) => {
      const fretted = frets.filter((f): f is number => !!f);
      return { frets, baseFret: fretted.length && Math.max(...fretted) > SPAN ? Math.min(...fretted) : 1 };
    });
}
