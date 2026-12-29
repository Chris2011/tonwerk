/** Where a note is played on a stringed instrument: zero-based string (lowest first, as in the model) and fret. */
export interface Fret {
  string: number;
  fret: number;
}

/**
 * Where a stringed instrument plays these pitches when nothing says so (a MIDI track): the highest pitch on the highest
 * free string it fits on, and so on down – low frets, open strings, as a beginner plays. A pitch that fits no free
 * string is left out.
 * shortcut: string by string, no hand position across notes; a real fingering would keep the hand where it is
 */
export function placeOnStrings(pitches: readonly number[], tuning: readonly number[], frets = 19): Fret[] {
  const free = new Set(tuning.keys());
  return [...pitches]
    .sort((a, b) => b - a)
    .flatMap((pitch) => {
      const string = [...free].reverse().find((s) => pitch - tuning[s]! >= 0 && pitch - tuning[s]! <= frets);
      if (string === undefined) {
        return [];
      }
      free.delete(string);
      return [{ string, fret: pitch - tuning[string]! }];
    });
}
