import type { InjectionKey } from 'vue';

/** Geometry of a piano keyboard: which keys are black, where each key sits, what it is called. */
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const BLACK = new Set([1, 3, 6, 8, 10]);

/** How the app writes a note name on the keys (in its language); without it they are English. */
export const NOTE_TEXT: InjectionKey<(name: string) => string> = Symbol('noteText');

export interface PianoKey {
  /** MIDI note, 60 = middle C. */
  midi: number;
  kind: 'white' | 'black';
  /** Left edge in white-key widths from the first key. */
  x: number;
  /** "C4", "F#4" … */
  name: string;
}

/** Black keys are this wide, in white-key widths. */
export const BLACK_WIDTH = 0.6;

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

export function pianoKeys(from: number, to: number): { keys: PianoKey[]; whiteCount: number } {
  const keys: PianoKey[] = [];
  let whites = 0;
  for (let midi = from; midi <= to; midi++) {
    const pc = pitchClass(midi);
    const name = `${NAMES[pc]}${Math.floor(midi / 12) - 1}`;
    if (BLACK.has(pc)) {
      // Centred on the border between the white keys around it.
      keys.push({ midi, kind: 'black', x: whites - BLACK_WIDTH / 2, name });
    } else {
      keys.push({ midi, kind: 'white', x: whites, name });
      whites++;
    }
  }
  return { keys, whiteCount: whites };
}
