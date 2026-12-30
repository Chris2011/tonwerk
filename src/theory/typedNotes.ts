/** Notes and drums as they are typed in every language of ours (TonScript, patterns). */

/** General MIDI drums by the names they are typed with; any other is `#` and its number. */
export const DRUM_NAMES: Record<string, number> = {
  kick: 36,
  snare: 38,
  rim: 37,
  clap: 39,
  hihat: 42,
  pedal: 44,
  open: 46,
  lowtom: 45,
  midtom: 47,
  hightom: 50,
  floortom: 43,
  crash: 49,
  ride: 51,
  bell: 53,
  splash: 55,
  china: 52,
  cowbell: 56,
  tambourine: 54,
  shaker: 70,
};
const STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** `b` instead of `d` gives one more step down: `bb` is B flat. */
const NOTE = /^([a-g])(##?|bb?)?([',]*)/i;
const DRUM = new RegExp(`^(?:(${Object.keys(DRUM_NAMES).join('|')})|#(\\d+))`, 'i');

/** Semitones above C, below 0 for a C flat. */
export const pitchClass = (letter: string, sign = '') => STEPS[letter.toLowerCase()]! + (sign[0] === '#' ? sign.length : -sign.length);

/** What was read at the front of a text, and what is written behind it. The pitch may be out of MIDI's range. */
export interface Typed {
  pitch: number;
  rest: string;
}

/** `kick`, `#81`: ask for it before a note, `crash` begins with a C. */
export function typedDrum(text: string): Typed | undefined {
  const drum = DRUM.exec(text);
  return drum ? { pitch: drum[1] ? DRUM_NAMES[drum[1].toLowerCase()]! : Number(drum[2]), rest: text.slice(drum[0].length) } : undefined;
}

/** `c`, `f#'`, `bb,`: a plain c is the middle C, `'` an octave higher, `,` one lower. */
export function typedNote(text: string): Typed | undefined {
  const note = NOTE.exec(text);
  if (!note) {
    return undefined;
  }
  const octave = [...note[3]!].reduce((sum, c) => sum + (c === "'" ? 1 : -1), 5);
  return { pitch: pitchClass(note[1]!, note[2]) + octave * 12, rest: text.slice(note[0].length) };
}
