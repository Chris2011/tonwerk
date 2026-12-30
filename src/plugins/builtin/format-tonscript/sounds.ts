import type { Project } from '@/plugin-api';
import { DRUMS, STEPS, TECHNIQUES } from './names';

type TabNote = Extract<Project['tracks'][number], { kind: 'tab' }>['measures'][number]['beats'][number]['notes'][number];

/** What a part is made of: its first note says it. */
export type Kind = 'notes' | 'drums' | 'tab';

/** `b` instead of `d` gives one more step down: `bb` is B flat. */
export const NOTE = /^([a-g])(##?|bb?)?([',]*)/i;
const DRUM = new RegExp(`^(?:(${Object.keys(DRUMS).join('|')})|#(\\d+))`, 'i');
const FRET = /^(\d+)\/(\d+|x)((?:[hpsvmln]|b[\d.]*)*)/i;
/** The highest fret there is. */
export const LAST_FRET = 36;

export const pitchClass = (letter: string, sign = '') => STEPS[letter.toLowerCase()]! + (sign[0] === '#' ? sign.length : -sign.length);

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
  const drum = DRUM.exec(token);
  if (drum) {
    const pitch = drum[1] ? DRUMS[drum[1].toLowerCase()]! : Number(drum[2]);
    return { kind: 'drums', rest: token.slice(drum[0].length), pitch, ...(pitch > 127 && { wrong: 'range' }) };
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
  const note = NOTE.exec(token);
  if (!note) {
    return undefined;
  }
  const octave = [...note[3]!].reduce((sum, c) => sum + (c === "'" ? 1 : -1), 5);
  const pitch = pitchClass(note[1]!, note[2]) + octave * 12;
  return { kind: 'notes', rest: token.slice(note[0].length), pitch, ...((pitch < 0 || pitch > 127) && { wrong: 'range' }) };
}
