import { shallowReactive } from 'vue';
import { AppError, GM_DRUMS, gmFamily, type Disposable, type PluginStorage, type Project, type ServiceMap } from '@/plugin-api';

type SongFile = Parameters<ServiceMap['formats']['read']>[0];
type StoredFile = { name: string; type: string; data: ArrayBuffer };
/** What a track holds: `tab`, `instrument` (notes), `chords` (a chord sheet), `audio`. */
export type TrackKind = Project['tracks'][number]['kind'];

/** A song in the library: what the list shows. The file itself is stored next to it. */
export interface Song {
  id: string;
  title: string;
  artist?: string;
  /** Instrument families (`guitar`, `bass`, `drums`, `piano` …), for the list and its search. */
  instruments: string[];
  /** The kinds of tracks in it, so only the openers that can show them are offered (missing for songs added before). */
  kinds?: TrackKind[];
  fileName: string;
  size: number;
  /** ISO dates. */
  addedAt: string;
  openedAt?: string;
  /** Marked with a star, to find it fast. */
  favourite?: boolean;
  /** Own words to sort songs by ("gig", "slow", "to learn"). */
  tags?: string[];
  /** The lyrics (and chord names) of its chord sheet, for the search; "" when it has none, missing for songs not read yet. */
  text?: string;
}

/** What a user changes on a song in the list. */
export type SongChange = Pick<Song, 'favourite' | 'tags'>;
const MAX_TAGS = 12;
const MAX_TAG = 30;
/** Tags as kept: trimmed, short, each once (case ignored), at most twelve. */
export const cleanTags = (tags: readonly unknown[]) => {
  const seen = new Set<string>();
  return tags
    .map((tag) => String(tag).trim().slice(0, MAX_TAG))
    .filter((tag) => tag && !seen.has(tag.toLowerCase()) && seen.add(tag.toLowerCase()))
    .slice(0, MAX_TAGS);
};
/** Searchable text of a song: its chord sheets' lines, chord names too; capped, songs are short. */
const MAX_TEXT = 20_000;
export const songText = (project: Project) =>
  project.tracks
    .flatMap((t) => (t.kind === 'chords' ? t.lines.map((l) => [l.text, ...l.chords.map((c) => c.chord)].join(' ')) : []))
    .join(' ')
    .slice(0, MAX_TEXT);

/** A plugin that can open a song (the tab player …). The library shows one button per opener. */
export interface SongOpener {
  id: string;
  /** i18n key (or plain text) of the button, e.g. "Play". */
  title: string;
  /** The kinds of tracks it shows; a song without any of them gets no button for it. Leave out to open every song. */
  kinds?: TrackKind[];
  open(song: Song): void | Promise<void>;
}

/** A place with songs to add (a page of a plugin); the library shows one button per source. */
export interface SongSource {
  id: string;
  /** i18n key (or plain text) of the button. */
  title: string;
  /** The route of its page. */
  to: string;
}

/** The song library: `ctx.services.get('library')` (list `library` in `dependsOn`). */
export interface LibraryService {
  /** All songs, newest first (reactive). */
  songs(): readonly Song[];
  /** The stored file of a song, as the format plugins read it. */
  file(id: string): Promise<StoredFile | undefined>;
  /** Adds an opener; it goes away with the plugin that brought it. */
  registerOpener(opener: SongOpener): Disposable;
  openers(): readonly SongOpener[];
  /** Adds a place to get songs from; it goes away with the plugin that brought it. */
  registerSource(source: SongSource): Disposable;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    library: LibraryService;
  }
}

/** Song files are small (a Guitar Pro file has a few KB); anything this big is no song file. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Instruments named by id instead of a General MIDI program. */
const KITS: Record<string, string> = { [GM_DRUMS]: 'drums' };

/** The instrument families a song uses, in track order. */
export function instrumentsOf(project: Project): string[] {
  const families = project.tracks.flatMap((track) => {
    if (track.kind === 'tab') {
      return [track.instrument];
    }
    if (track.kind !== 'instrument') {
      return [];
    }
    const ref = track.instrument;
    return ['gmProgram' in ref ? gmFamily(ref.gmProgram) : (KITS[ref.instrumentId] ?? 'other')];
  });
  return [...new Set(families)];
}

/** Puts something into a list until it is disposed of. */
function listed<T>(list: T[], item: T): Disposable {
  list.push(item);
  return {
    dispose: () => {
      const index = list.indexOf(item);
      if (index >= 0) {
        list.splice(index, 1);
      }
    },
  };
}

const fileKey = (id: string) => `file:${id}`;
const toStoredFile = async (file: SongFile): Promise<StoredFile> =>
  file instanceof File ? { name: file.name, type: file.type, data: await file.arrayBuffer() } : file;

/**
 * The library's data: the list under `songs`, each file under `file:<id>` in the plugin's storage (IndexedDB), so
 * listing never loads the files. Adding reads the file once with the format plugins – a file they cannot read is
 * refused before it is stored.
 */
export function createSongLibrary(storage: PluginStorage, formats: Pick<ServiceMap['formats'], 'read' | 'write'>) {
  const songs = shallowReactive<Song[]>([]);
  const openers = shallowReactive<SongOpener[]>([]);
  const sources = shallowReactive<SongSource[]>([]);
  const save = () => storage.set('songs', [...songs]);
  /** What the format plugins make of a song's file. */
  async function read(id: string): Promise<Project> {
    const file = await storage.get<StoredFile | undefined>(fileKey(id), undefined);
    if (!file) {
      throw new AppError('library.missing', `No song "${id}"`, { id });
    }
    return formats.read(file);
  }

  return {
    songs,
    openers,
    sources,
    read,
    async load() {
      songs.splice(0, songs.length, ...(await storage.get<Song[]>('songs', [])));
    },
    /** Adds a file; a source that knows the song better than the file does names it. */
    async add(input: SongFile, named: { title?: string; artist?: string } = {}): Promise<Song> {
      const file = await toStoredFile(input);
      if (file.data.byteLength > MAX_FILE_BYTES) {
        throw new AppError('library.tooLarge', `"${file.name}" is too large for a song file`, { name: file.name });
      }
      const project = await formats.read(file);
      const song: Song = {
        id: crypto.randomUUID(),
        title: named.title || project.title,
        artist: named.artist || project.artist,
        instruments: instrumentsOf(project),
        kinds: [...new Set(project.tracks.map((t) => t.kind))],
        text: songText(project),
        fileName: file.name,
        size: file.data.byteLength,
        addedAt: new Date().toISOString(),
      };
      await storage.set(fileKey(song.id), file);
      songs.unshift(song);
      await save();
      return song;
    },
    async remove(id: string) {
      const index = songs.findIndex((s) => s.id === id);
      if (index < 0) {
        throw new AppError('library.missing', `No song "${id}"`, { id });
      }
      songs.splice(index, 1);
      await save();
      await storage.delete(fileKey(id));
    },
    /** Sets a song's star or tags. */
    async update(id: string, change: SongChange) {
      const index = songs.findIndex((s) => s.id === id);
      if (index < 0) {
        throw new AppError('library.missing', `No song "${id}"`, { id });
      }
      const next = { ...songs[index]! };
      if (change.favourite !== undefined) {
        next.favourite = !!change.favourite;
      }
      if (change.tags !== undefined) {
        next.tags = cleanTags(change.tags);
      }
      songs.splice(index, 1, next);
      await save();
    },
    /** Reads the lyrics of songs added before they were kept, once each, for the search. */
    async readMissingTexts() {
      let changed = false;
      for (const song of [...songs]) {
        if (song.text !== undefined) {
          continue;
        }
        const file = await storage.get<StoredFile | undefined>(fileKey(song.id), undefined);
        const text = file ? await formats.read(file).then(songText, () => '') : '';
        const index = songs.findIndex((s) => s.id === song.id);
        if (index >= 0) {
          songs.splice(index, 1, { ...songs[index]!, text });
          changed = true;
        }
      }
      if (changed) {
        await save();
      }
    },
    async markOpened(id: string) {
      const index = songs.findIndex((s) => s.id === id);
      if (index >= 0) {
        songs.splice(index, 1, { ...songs[index]!, openedAt: new Date().toISOString() });
        await save();
      }
    },
    file: (id: string) => storage.get<StoredFile | undefined>(fileKey(id), undefined),
    /** A song written in another format (a writer's id): its file, named after the song. */
    async saveAs(id: string, formatId: string): Promise<File> {
      const song = songs.find((s) => s.id === id);
      if (!song) {
        throw new AppError('library.missing', `No song "${id}"`, { id });
      }
      const { data, extension } = await formats.write(await read(id), formatId);
      // what file systems refuse in a name
      const name =
        song.title
          .replace(/[\\/:*?"<>|]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim() || 'Song';
      return new File([data], `${name}.${extension}`, { type: data.type });
    },
    registerOpener: (opener: SongOpener) => listed(openers, opener),
    registerSource: (source: SongSource) => listed(sources, source),
  };
}

export type SongLibrary = ReturnType<typeof createSongLibrary>;

/** The openers that can show this song: those for any of its track kinds (all of them for songs added before kinds were kept). */
export const openersFor = (song: Song, openers: readonly SongOpener[]) =>
  openers.filter((o) => !o.kinds || !song.kinds || o.kinds.some((k) => song.kinds!.includes(k)));

/** The song opened last, if a player for it is on. */
export function lastPlayed(songs: readonly Song[], openers: readonly SongOpener[]) {
  const [song] = songs.filter((s) => s.openedAt).sort((a, b) => b.openedAt!.localeCompare(a.openedAt!));
  const opener = song && openersFor(song, openers)[0];
  return opener && { song, opener };
}
