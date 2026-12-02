import { AppError, persisted, type PluginStorage } from '@/plugin-api';

/** A setlist: songs of the library in the order they are played. */
export interface Setlist {
  id: string;
  name: string;
  /** Song ids, in order; a song may come more than once. */
  songs: string[];
}

/** Where a song stands in a setlist, and the songs before and after it. */
export interface SetlistPlace {
  list: Setlist;
  /** 0-based. */
  index: number;
  previous?: string;
  next?: string;
}

const MAX_NAME = 80;
const cleanName = (name: unknown) =>
  String(name ?? '')
    .trim()
    .slice(0, MAX_NAME);
/** Keeps stored lists usable: an id, a name, song ids as strings. */
export const checkedLists = (stored: unknown): Setlist[] =>
  (Array.isArray(stored) ? stored : []).flatMap((list) =>
    list && typeof list.id === 'string'
      ? [
          {
            id: list.id,
            name: cleanName(list.name) || '…',
            songs: Array.isArray(list.songs) ? list.songs.filter((s: unknown) => typeof s === 'string') : [],
          },
        ]
      : [],
  );

/** The setlists, kept in the plugin's storage; each change is saved. */
export function createSetlists(storage: Pick<PluginStorage, 'get' | 'set'>) {
  const lists = persisted<Setlist[]>(storage, 'lists', [], checkedLists);
  const find = (id: string) => {
    const list = lists.value.find((l) => l.id === id);
    if (!list) {
      throw new AppError('setlists.missing', 'The setlist does not exist', { id });
    }
    return list;
  };
  const replace = (id: string, change: Partial<Omit<Setlist, 'id'>>) => {
    find(id);
    lists.value = lists.value.map((l) => (l.id === id ? { ...l, ...change } : l));
  };
  return {
    lists,
    get: (id: string) => lists.value.find((l) => l.id === id),
    create(name: string): Setlist {
      const clean = cleanName(name);
      if (!clean) {
        throw new AppError('setlists.noName', 'A setlist needs a name');
      }
      const list = { id: crypto.randomUUID(), name: clean, songs: [] };
      lists.value = [...lists.value, list];
      return list;
    },
    rename(id: string, name: string): void {
      const clean = cleanName(name);
      if (!clean) {
        throw new AppError('setlists.noName', 'A setlist needs a name');
      }
      replace(id, { name: clean });
    },
    setSongs: (id: string, songs: readonly string[]) => replace(id, { songs: songs.filter((s) => typeof s === 'string') }),
    remove(id: string): void {
      find(id);
      lists.value = lists.value.filter((l) => l.id !== id);
    },
    /** Where the song at `index` stands in a list – undefined when it is not there. */
    place(listId: string, index: number): SetlistPlace | undefined {
      const list = lists.value.find((l) => l.id === listId);
      if (!list || !list.songs[index]) {
        return undefined;
      }
      return { list, index, previous: list.songs[index - 1], next: list.songs[index + 1] };
    },
  };
}
export type Setlists = ReturnType<typeof createSetlists>;

/** Moves the item at `from` one place up (-1) or down (1); out of range leaves the list as it is. */
export function moved<T>(items: readonly T[], from: number, by: -1 | 1): T[] {
  const to = from + by;
  if (to < 0 || to >= items.length) {
    return [...items];
  }
  const out = [...items];
  [out[from], out[to]] = [out[to]!, out[from]!];
  return out;
}
