import { isFolder } from '@/plugin-api';

/** A track as the routing page shows it: where its sound goes, and what drives its effects. */
export interface Route {
  id: string;
  name: string;
  /** A bus to send to – a folder is none. */
  bus: boolean;
  /** The folder it plays through, by name. */
  folder?: string;
  /** The buses it sends to, by id. */
  sends: Set<string>;
  /** Effects driven by another track: the effect's name (i18n key) and that track's name. */
  keys: { effect: string; by: string }[];
}

interface TrackLike {
  id: string;
  name: string;
  kind: string;
  folded?: boolean;
  folder?: string;
  sends: readonly { target: string }[];
  inserts: readonly { effect: string; key?: string }[];
}

/** The routes of a song's tracks, the folders and then the buses last; `nameOf` gives an effect's name key. */
export function routesOf(tracks: readonly TrackLike[], nameOf: (effect: string) => string): Route[] {
  const names = new Map(tracks.map((t) => [t.id, t.name]));
  const rank = (t: TrackLike) => (isFolder(t) ? 1 : t.kind === 'bus' ? 2 : 0);
  return [...tracks]
    .sort((a, b) => rank(a) - rank(b))
    .map((t) => ({
      id: t.id,
      name: t.name,
      bus: t.kind === 'bus' && !isFolder(t),
      ...(t.folder && names.has(t.folder) ? { folder: names.get(t.folder)! } : {}),
      sends: new Set(t.sends.map((s) => s.target)),
      keys: t.inserts.flatMap((slot) =>
        slot.key && names.has(slot.key) ? [{ effect: nameOf(slot.effect), by: names.get(slot.key)! }] : [],
      ),
    }));
}
