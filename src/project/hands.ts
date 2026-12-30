import type { Hand, InstrumentTrack } from './types';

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
