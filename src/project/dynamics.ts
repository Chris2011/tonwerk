/** How loud written music is, from very soft to very loud, and the velocity that stands for each (as Guitar Pro plays them). */
export const DYNAMICS: readonly { name: string; velocity: number }[] = [
  { name: 'ppp', velocity: 24 },
  { name: 'pp', velocity: 36 },
  { name: 'p', velocity: 50 },
  { name: 'mp', velocity: 64 },
  { name: 'mf', velocity: 78 },
  { name: 'f', velocity: 92 },
  { name: 'ff', velocity: 106 },
  { name: 'fff', velocity: 118 },
];

/** The nearest level (an index of `DYNAMICS`). */
export const dynamicOf = (velocity: number): number =>
  DYNAMICS.reduce((best, { velocity: v }, i) => (Math.abs(v - velocity) < Math.abs(DYNAMICS[best]!.velocity - velocity) ? i : best), 0);

/**
 * For the loudest note of each beat in order: the level it was written with, or undefined where someone only played as
 * hard as that by chance – a written one has another beside it.
 */
export function writtenLevels(velocities: readonly number[]): (number | undefined)[] {
  const exact = velocities.map((v) => DYNAMICS.findIndex((d) => d.velocity === v));
  return exact.map((level, i) => (level >= 0 && (exact[i + 1] ?? level) >= 0 ? level : undefined));
}

/** How far the average of a bar is from the level before until it is another one. */
const CLEAR = 10;

/**
 * The level at each beat of each bar, from the loudest velocity that begins there (none in a rest). Written levels count
 * at once; played music is as loud as its bar, or every note would get a mark.
 */
export function levelsOf(bars: readonly (readonly (number | undefined)[])[]): (number | undefined)[][] {
  const written = writtenLevels(bars.flat().filter((v) => v !== undefined));
  let level: number | undefined;
  let next = 0;
  return bars.map((bar) => {
    const heard = bar.filter((v) => v !== undefined);
    const here = written.slice(next, next + heard.length);
    next += heard.length;
    const mean = heard.reduce((sum, v) => sum + v, 0) / Math.max(1, heard.length);
    if (
      heard.length &&
      here.every((l) => l === undefined) &&
      !(level !== undefined && Math.abs(DYNAMICS[level]!.velocity - mean) < CLEAR)
    ) {
      level = dynamicOf(mean);
    }
    let i = 0;
    return bar.map((v) => {
      if (v === undefined) {
        return level;
      }
      // the first notes of a part may be played, not written
      level = here[i++] ?? level ?? dynamicOf(v);
      return level;
    });
  });
}
