import type { Track } from './types';

/**
 * Whether the sound of track `from` reaches track `to`: through its sends, or as the key (sidechain) of an effect on
 * another track. A key from `to` into `from` would then close a loop – Web Audio plays such a loop as silence.
 */
export function feeds(tracks: readonly Pick<Track, 'id' | 'sends' | 'inserts'>[], from: string, to: string): boolean {
  const next = (id: string) => [
    ...(tracks.find((t) => t.id === id)?.sends.map((s) => s.target) ?? []),
    ...tracks.filter((t) => t.inserts.some((slot) => slot.key === id)).map((t) => t.id),
  ];
  const seen = new Set<string>();
  const todo = [from];
  while (todo.length) {
    const id = todo.pop()!;
    if (id === to) {
      return true;
    }
    if (!seen.has(id)) {
      seen.add(id);
      todo.push(...next(id));
    }
  }
  return false;
}
