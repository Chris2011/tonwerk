/** A track as the routing page shows it: where its sound goes, and what drives its effects. */
export interface Route {
  id: string;
  name: string;
  bus: boolean;
  /** The buses it sends to, by id. */
  sends: Set<string>;
  /** Effects driven by another track: the effect's name (i18n key) and that track's name. */
  keys: { effect: string; by: string }[];
}

interface TrackLike {
  id: string;
  name: string;
  kind: string;
  sends: readonly { target: string }[];
  inserts: readonly { effect: string; key?: string }[];
}

/** The routes of a song's tracks, the buses last; `nameOf` gives an effect's name key. */
export function routesOf(tracks: readonly TrackLike[], nameOf: (effect: string) => string): Route[] {
  const names = new Map(tracks.map((t) => [t.id, t.name]));
  return [...tracks]
    .sort((a, b) => Number(a.kind === 'bus') - Number(b.kind === 'bus'))
    .map((t) => ({
      id: t.id,
      name: t.name,
      bus: t.kind === 'bus',
      sends: new Set(t.sends.map((s) => s.target)),
      keys: t.inserts.flatMap((slot) =>
        slot.key && names.has(slot.key) ? [{ effect: nameOf(slot.effect), by: names.get(slot.key)! }] : [],
      ),
    }));
}
