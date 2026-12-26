/** One line of `songs.json` (`scripts/fetch-openscore-list.mjs`); composer, set and title as the folders are called. */
type Line = readonly [id: number, composer: string, set: string, title: string, languages: string, poet: string];

/** One line of `quartets.json` (same script); composer and folder as on GitHub, the part 0 when the score is the whole work. */
type QuartetLine = readonly [id: number, composer: string, folder: string, title: string, part: number];

/** What a piece is for. */
export type SongKind = 'song' | 'voice' | 'choir' | 'guitar' | 'piano' | 'organ' | 'strings' | 'bowed' | 'wind' | 'ensemble' | 'japanese';

/** A song that is free to play and share. */
export interface FreeSong {
  /** Its own among all collections. */
  id: string;
  title: string;
  composer: string;
  /** The collection it is from; "" when it stands alone. */
  set: string;
  poet: string;
  /** Codes such as `DE`. */
  languages: string[];
  kind: SongKind;
  /** Where its file is. */
  url: string;
  /** The name its file has in the song library: tells whether it is there already. */
  fileName: string;
  /** Who is to be named, and the licence that asks for it. */
  credit?: string;
}

/** Songs from one place. */
export interface SongCollection {
  id: string;
  /** What the place is called, and its page. */
  name: string;
  address: string;
  /** Message key: what one may do with the songs. */
  terms: string;
  songs: () => Promise<FreeSong[]>;
}

/** Songs many people know, in the order they are offered before anything is searched. */
const KNOWN = [
  6389103, // Schubert: Ave Maria
  5701612, // Brahms: Wiegenlied
  30321236, // Schubert: Heidenröslein
  6900961, // Schubert: Die Forelle
  5004835, // Schubert: Ständchen
  5016466, // Schubert: Der Lindenbaum
  6180725, // Schubert: An die Musik
  4976777, // Schumann: Im wunderschönen Monat Mai
  6810863, // Fauré: Après un rêve
  4987640, // Schumann: Mondnacht
  6199578, // Strauss: Morgen!
  29062370, // Schubert: Der Erlkönig
];

/** Written the same however it is typed: `Après` and `apres`, `’` and `'`. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('’', "'").replaceAll('ß', 'ss').toLowerCase();
const spaced = (folder: string) => folder.replaceAll('_', ' ').trim();
/** `Indy,_Vincent_d’` → `Vincent d’Indy`. */
function nameOf(composer: string): string {
  const [last, ...first] = spaced(composer).split(', ');
  return [...first, last].join(' ').replace('d’ ', 'd’');
}
/** The well-known ones first, the others as they were. */
function knownFirst(all: readonly FreeSong[], known: readonly string[]): FreeSong[] {
  const first = known.flatMap((id) => all.find((song) => song.id === id) ?? []);
  return [...first, ...all.filter((song) => !first.includes(song))];
}

function songOf(line: Line, commit: string): FreeSong {
  const [id, composer, folder, name, languages, poet] = line;
  const set = spaced(folder);
  // in a set, the folder begins with the number of the song
  const title = set ? spaced(name).replace(/^\d+ (?=.)/, '') : spaced(name);
  const path = [composer, folder, name].map(encodeURIComponent).join('/');
  return {
    id: `lc${id}`,
    title,
    composer: nameOf(composer),
    set,
    poet,
    kind: 'voice',
    languages: languages.split(' ').filter(Boolean),
    url: `https://raw.githubusercontent.com/OpenScore/Lieder/${commit}/scores/${path}/lc${id}.mxl`,
    fileName: `lc${id}.mxl`,
  };
}

/** The OpenScore Lieder corpus: the well-known songs first, then by composer. The list comes with the app; nothing is fetched. */
export const openScore: SongCollection = {
  id: 'openscore',
  name: 'OpenScore Lieder',
  address: 'https://github.com/OpenScore/Lieder',
  terms: 'openscore.terms',
  songs: async () => {
    const { commit, songs } = (await import('./songs.json')).default;
    return knownFirst(
      (songs as unknown as Line[]).map((line) => songOf(line, commit)),
      KNOWN.map((id) => `lc${id}`),
    );
  },
};

const KNOWN_QUARTETS = [
  20428156, // Haydn: Emperor
  8885439, // Dvořák: American
  7397765, // Schubert: Death and the Maiden
  10675759, // Borodin: No. 2, with the Nocturne
  7353137, // Mozart: The Hunt
  7284122, // Haydn: The Lark
  8482283, // Ravel
  8661306, // Debussy
];

/** The OpenScore String Quartets: whole works, a few in single movements. The list comes with the app; nothing is fetched. */
export const openScoreQuartets: SongCollection = {
  id: 'openscore-quartets',
  name: 'OpenScore String Quartets',
  address: 'https://github.com/OpenScore/StringQuartets',
  terms: 'openscore.terms',
  songs: async () => {
    const { commit, songs } = (await import('./quartets.json')).default;
    const all = (songs as unknown as QuartetLine[]).map(([id, composer, folder, title, part]): FreeSong => {
      const path = [composer, folder].map(encodeURIComponent).join('/');
      return {
        id: `sq${id}`,
        title: part ? `${title} – ${part}` : title,
        composer: nameOf(composer),
        set: '',
        poet: '',
        kind: 'strings',
        languages: [],
        url: `https://raw.githubusercontent.com/OpenScore/StringQuartets/${commit}/scores/${path}/sq${id}.mxl`,
        fileName: `sq${id}.mxl`,
      };
    });
    return knownFirst(
      all,
      KNOWN_QUARTETS.map((id) => `sq${id}`),
    );
  },
};

/** The words the search looks through, kept once made. */
const searched = new WeakMap<FreeSong, string>();
function wordsOf(song: FreeSong): string {
  const words = searched.get(song) ?? plain([song.title, song.composer, song.set, song.poet].join(' '));
  searched.set(song, words);
  return words;
}

/** The songs with every word of the query in title, composer, set or poet – for this, and with words in this language (`DE`). */
export function findSongs(songs: readonly FreeSong[], query: string, only: { kind?: string; language?: string } = {}): FreeSong[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return songs.filter(
    (song) =>
      (!only.kind || song.kind === only.kind) &&
      (!only.language || song.languages.includes(only.language)) &&
      words.every((word) => wordsOf(song).includes(word)),
  );
}
