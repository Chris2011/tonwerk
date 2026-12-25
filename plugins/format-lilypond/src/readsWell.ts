import { barsOf, chosen, lead, Reader, sizeOf } from './readLilyPond';

/**
 * Whether Tonwerk reads this LilyPond file as its author meant it, told without LilyPond: the bar checks (`|`) must fall on
 * the bars Tonwerk counts, and no other score of the file may hold more than the one that is played. For lists of scores
 * (`scripts/fetch-mutopia-list.mjs`), not for opening a file. Of 65 pieces compared with a MIDI file LilyPond made, none that passed was wrong.
 */
export function readsWell(text: string): boolean {
  // an octave said only in the \midi block is not read
  if (/\\midi\s*\{[^}]*\\transposition/.test(text)) {
    return false;
  }
  let scores: Reader['scores'];
  try {
    scores = new Reader(text).scores;
  } catch {
    return false;
  }
  const [score, ...parts] = chosen(scores);
  if (!score || parts.length || scores.some((s) => sizeOf(s) > sizeOf(score) * 1.02)) {
    return false;
  }
  const shift = lead(score);
  const checks = score.checks.map((tick) => tick + shift);
  const starts = new Set(
    barsOf(
      score.meters.map((m) => ({ ...m, tick: m.tick && m.tick + shift })),
      Math.max(0, ...checks) + 1,
    ).map((b) => b.tick),
  );
  const off = checks.filter((tick) => ![tick - 1, tick, tick + 1].some((t) => starts.has(t)));
  return checks.length >= starts.size * 0.4 && off.length <= checks.length * 0.02;
}
