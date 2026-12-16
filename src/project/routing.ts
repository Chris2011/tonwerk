import type { Track } from './types';

/** Whether a track is a folder: a bus other tracks lie in. Folders do not lie in folders. */
export const isFolder = (track: { readonly kind?: string; readonly folded?: boolean }): boolean =>
  track.kind === 'bus' && track.folded !== undefined;

/**
 * Whether the sound of track `from` reaches track `to`: through its folder or its sends, or as the key (sidechain) of an effect on
 * another track. A key from `to` into `from` would then close a loop – Web Audio plays such a loop as silence.
 */
export function feeds(tracks: readonly Pick<Track, 'id' | 'sends' | 'inserts' | 'folder'>[], from: string, to: string): boolean {
  const next = (id: string) => [
    ...tracks.filter((t) => t.id === id).flatMap((t) => [...t.sends.map((s) => s.target), ...(t.folder ? [t.folder] : [])]),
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
