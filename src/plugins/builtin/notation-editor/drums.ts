/**
 * The drums of the editor in the order of the keys 1–9: `pitch` is the General MIDI number, `also` others of the same name;
 * `line` where alphaTab draws it, in lines and gaps below the top line.
 */
export const PADS = [
  { id: 'kick', pitch: 36, also: [35], line: 7, basic: true },
  { id: 'snare', pitch: 38, also: [40], line: 3, basic: true },
  { id: 'hat', pitch: 42, also: [], line: -1, basic: true },
  { id: 'openHat', pitch: 46, also: [], line: -1, basic: true },
  { id: 'crash', pitch: 49, also: [52, 55, 57], line: -2, basic: true },
  { id: 'ride', pitch: 51, also: [53, 59], line: 0, basic: true },
  { id: 'highTom', pitch: 50, also: [48], line: 1, basic: true },
  { id: 'midTom', pitch: 47, also: [45], line: 4, basic: true },
  { id: 'lowTom', pitch: 43, also: [41], line: 6, basic: true },
  { id: 'pedalHat', pitch: 44, also: [], line: 9, basic: false },
  { id: 'sideStick', pitch: 37, also: [], line: 3, basic: false },
  { id: 'clap', pitch: 39, also: [], line: 3, basic: false },
] as const;
export type Pad = (typeof PADS)[number];

export const padOf = (pitch: number): Pad | undefined =>
  PADS.find((p) => p.pitch === pitch || (p.also as readonly number[]).includes(pitch));

/** The drum meant by a line or gap: the first one there, else the nearest. */
export function drumOn(line: number): number {
  const far = (p: Pad) => Math.abs(p.line - line);
  return PADS.reduce<Pad>((best, p) => (far(p) < far(best) ? p : best), PADS[0]).pitch;
}
/** The percussion sounds of General MIDI; other keys of a keyboard are no drums. */
export const isDrum = (pitch: number) => pitch >= 27 && pitch <= 87;
