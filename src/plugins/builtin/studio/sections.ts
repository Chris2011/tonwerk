/** Song parts in bars – where a new one goes and where a dragged one lands. */
export interface Bars {
  start: number;
  end: number;
}

/** The names a part gets in simple mode, in the order a song often has them. */
export const PART_NAMES = ['intro', 'verse', 'chorus', 'bridge', 'solo', 'outro'] as const;
/** Bars of a new part. */
const NEW_BARS = 4;

/** Where a new part goes: from the bar of the playhead (or after the part it is in), four bars, up to the next part. */
export function newPart(parts: readonly Bars[], here: number): Bars {
  let start = here;
  for (const part of parts) {
    if (start >= part.start && start < part.end) {
      start = part.end;
    }
  }
  const next = parts.filter((p) => p.start > start).reduce((at, p) => Math.min(at, p.start), Infinity);
  return { start, end: Math.min(start + NEW_BARS, next) };
}

/**
 * Where a part dropped with its start at bar `to` goes: the `toBar` of `time.move`, or undefined when it stays.
 * It never lands inside another part: then it goes to that part's nearer edge.
 */
export function dropAt(parts: readonly Bars[], part: Bars, to: number): number | undefined {
  const length = part.end - part.start;
  // the others as they lie once the part is taken out
  const others = parts
    .filter((p) => p.start !== part.start)
    .map((p) => (p.start >= part.end ? { start: p.start - length, end: p.end - length } : p));
  let at = Math.max(0, to);
  const hit = others.find((p) => at > p.start && at < p.end);
  if (hit) {
    at = at - hit.start <= hit.end - at ? hit.start : hit.end;
  }
  if (at === part.start) {
    return undefined;
  }
  return at > part.start ? at + length : at;
}
