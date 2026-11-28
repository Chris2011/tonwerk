/** General MIDI program families, eight programs each. */
const GM_FAMILIES = [
  'piano',
  'percussion',
  'organ',
  'guitar',
  'bass',
  'strings',
  'ensemble',
  'brass',
  'reed',
  'pipe',
  'synth',
  'synth',
  'effects',
  'ethnic',
  'percussion',
  'effects',
] as const;

/** The instrument family (`guitar`, `bass`, `piano` …) of a General MIDI program (0–127). */
export const gmFamily = (program: number): string => GM_FAMILIES[Math.floor(program / 8)] ?? 'other';
