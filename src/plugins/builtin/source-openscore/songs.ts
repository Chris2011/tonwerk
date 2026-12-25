/** One line of `songs.json` (`scripts/fetch-openscore-list.mjs`); composer, set and title as the folders are called. */
type Line = readonly [id: number, composer: string, set: string, title: string, languages: string, poet: string];

/** A song of the OpenScore Lieder corpus: voice and piano, mostly. */
export interface FreeSong {
  id: number;
  title: string;
  composer: string;
  /** The collection it is from; "" when it stands alone. */
  set: string;
  poet: string;
  /** Codes such as `DE`. */
  languages: string[];
  /** Its file on GitHub. */
  url: string;
  /** What the search looks through. */
  words: string;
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

function songOf(line: Line, commit: string): FreeSong {
  const [id, composer, folder, name, languages, poet] = line;
  const set = spaced(folder);
  // in a set, the folder begins with the number of the song
  const title = set ? spaced(name).replace(/^\d+ (?=.)/, '') : spaced(name);
  const [last, ...first] = spaced(composer).split(', ');
  const path = [composer, folder, name].map(encodeURIComponent).join('/');
  const song = { id, title, composer: [...first, last].join(' '), set, poet };
  return {
    ...song,
    languages: languages.split(' ').filter(Boolean),
    url: `https://raw.githubusercontent.com/OpenScore/Lieder/${commit}/scores/${path}/lc${id}.mxl`,
    words: plain(Object.values(song).slice(1).join(' ')),
  };
}

/** The name its file has in the song library: tells whether it is there already. */
export const fileNameOf = ({ id }: Pick<FreeSong, 'id'>) => `lc${id}.mxl`;

let list: Promise<FreeSong[]> | undefined;
/** All songs: the well-known ones first, then by composer. The list comes with the app; nothing is fetched. */
export function freeSongs(): Promise<FreeSong[]> {
  list ??= import('./songs.json').then(({ default: { commit, songs } }) => {
    const all = (songs as unknown as Line[]).map((line) => songOf(line, commit));
    const known = KNOWN.flatMap((id) => all.find((song) => song.id === id) ?? []);
    return [...known, ...all.filter((song) => !known.includes(song))];
  });
  return list;
}

/** The songs with every word of the query in title, composer, set or poet, and words in this language (`DE`). */
export function findSongs(songs: readonly FreeSong[], query: string, language = ''): FreeSong[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return songs.filter((song) => (!language || song.languages.includes(language)) && words.every((word) => song.words.includes(word)));
}
