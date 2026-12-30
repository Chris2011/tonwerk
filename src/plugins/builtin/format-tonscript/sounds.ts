import { pitchClass, typedDrum, typedNote, type Project } from '@/plugin-api';
import { TECHNIQUES } from './names';

type TabNote = Extract<Project['tracks'][number], { kind: 'tab' }>['measures'][number]['beats'][number]['notes'][number];

/** What a part is made of: its first note says it. */
export type Kind = 'notes' | 'drums' | 'tab';

const FRET = /^(\d+)\/(\d+|x)((?:[hpsvmln]|b[\d.]*)*)/i;
/** The highest fret there is. */
export const LAST_FRET = 36;

/** "E2 A2 D3" as pitches, lowest string first. */
export function stringsOf(text: string): number[] | undefined {
  const strings = text.trim().split(/\s+/);
  const pitches = strings.map((s) => /^([A-G])(#|b)?(\d)$/i.exec(s));
  return pitches.every((m) => m) ? pitches.map((m) => pitchClass(m![1]!, m![2]) + (Number(m![3]) + 1) * 12) : undefined;
}

/** A note, drum or fret, and what is written behind it. A tab's pitch is its string, the lowest is 0. */
export interface Sound {
  kind: Kind;
  rest: string;
  pitch: number;
  fret?: TabNote;
  /** There is no such one. */
  wrong?: 'range' | 'string' | 'fret';
}

/** Reads one sound at the front of `token`; undefined when it is none. `strings`: how many a tab has. */
export function readSound(token: string, strings: number): Sound | undefined {
  // a drum before a note: `crash` begins with a C
  const drum = typedDrum(token);
  if (drum) {
    return { kind: 'drums', ...drum, ...(drum.pitch > 127 && { wrong: 'range' }) };
  }
  const fret = FRET.exec(token);
  if (fret) {
    const string = strings - Number(fret[1]);
    const dead = /x/i.test(fret[2]!);
    const techniques: NonNullable<TabNote['techniques']> = [...fret[3]!.toLowerCase().matchAll(/b([\d.]*)|[a-z]/g)].map(([sign, by]) =>
      by === undefined
        ? { type: TECHNIQUES[sign as keyof typeof TECHNIQUES] }
        : // a bend goes up a whole tone where nothing is said
          { type: 'bend', semitones: Number(by) || 2 },
    );
    if (dead) {
      techniques.push({ type: 'dead' });
    }
    const wrong = string < 0 || string >= strings ? 'string' : !dead && Number(fret[2]) > LAST_FRET ? 'fret' : undefined;
    return {
      kind: 'tab',
      rest: token.slice(fret[0].length),
      pitch: string,
      fret: { string, fret: dead ? 0 : Number(fret[2]), ...(techniques.length && { techniques }) },
      ...(wrong && { wrong }),
    };
  }
  const note = typedNote(token);
  return note && { kind: 'notes', ...note, ...((note.pitch < 0 || note.pitch > 127) && { wrong: 'range' }) };
}
