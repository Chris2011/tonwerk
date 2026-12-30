import type { Hand, InstrumentTrack, Lyric, Note } from './types';

type Part = {
  readonly instrument: Readonly<InstrumentTrack['instrument']>;
  readonly clips: readonly { readonly notes: readonly { pitch: number; hand?: Hand }[] }[];
};

const MIDDLE_C = 60;
/** Notes that go below this need lines of their own; a tune that only dips under middle C does not. */
const LOW = 55;

/** The hand that plays a note: as it is written, or by which side of middle C it is on. */
export const handOf = ({ pitch, hand }: { pitch: number; hand?: Hand }): Hand => hand ?? (pitch >= MIDDLE_C ? 'right' : 'left');

export const isPiano = ({ instrument }: Pick<Part, 'instrument'>) => 'gmProgram' in instrument && instrument.gmProgram < 8;

/**
 * Whether a part is written for two hands: its notes say so, or it is a piano that is played high and low.
 * shortcut: without a written hand middle C divides them; look at the reach of a hand when recorded pieces read badly.
 */
export function twoHands(track: Part): boolean {
  const notes = track.clips.flatMap((c) => c.notes);
  return (
    new Set(notes.map((n) => handOf(n))).size === 2 && (notes.some((n) => n.hand) || (isPiano(track) && notes.some((n) => n.pitch < LOW)))
  );
}

/** A staff as a file format's reader finds it; `name` and `program` only where the file says them. */
interface ReadStaff {
  name: string;
  program?: number;
  drums: boolean;
  notes: Note[];
  lyrics: Lyric[];
}
/**
 * Staves a file joins with a brace (`braceOf`: the same for each of them) as one part: the first is the right hand, what is
 * below it the left. Staves that differ in name or instrument stay apart – a brace joins two violins too.
 */
export function joinHands<S extends ReadStaff>(staves: readonly S[], braceOf: (staff: S) => unknown): S[] {
  return staves.flatMap((staff) => {
    const brace = braceOf(staff);
    const all = brace === undefined ? [staff] : staves.filter((s) => braceOf(s) === brace);
    const names = new Set(all.map((s) => s.name).filter(Boolean));
    const programs = new Set(all.flatMap((s) => s.program ?? []));
    if (all.length < 2 || names.size > 1 || programs.size > 1 || all.some((s) => s.drums)) {
      return [staff];
    }
    if (staff !== all[0]) {
      return [];
    }
    const both = all.filter((s) => s.notes.length).length > 1;
    const lyrics = all.flatMap((s) => s.lyrics);
    return [
      {
        ...staff,
        name: [...names][0] ?? '',
        program: [...programs][0],
        notes: all
          .flatMap((s, i) => (both ? s.notes.map((n): Note => ({ ...n, hand: i ? 'left' : 'right' })) : s.notes))
          .sort((a, b) => a.tick - b.tick || a.pitch - b.pitch),
        // of words both staves have at one time the upper ones
        lyrics: lyrics
          .filter((l, i) => lyrics.findIndex((o) => o.tick === l.tick && o.verse === l.verse) === i)
          .sort((a, b) => a.tick - b.tick),
      },
    ];
  });
}
