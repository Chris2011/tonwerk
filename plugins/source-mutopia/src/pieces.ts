import type { ServiceMap } from '@/plugin-api';

type Collection = Parameters<ServiceMap['freeSongs']['register']>[0];
type Piece = Awaited<ReturnType<Collection['songs']>>[number];
/** One line of `pieces.json` (`scripts/fetch-mutopia-list.mjs`); the number is Mutopia's own, the place its folder and file. */
type Line = readonly [
  number: number,
  place: string,
  title: string,
  composer: string,
  opus: string,
  kind: Piece['kind'],
  licence: number,
  typesetter: string,
];

/** Pieces many people know, in the order they are offered before anything is searched. */
const KNOWN = [
  795, // Spanish Romance
  521, // Silent Night
  1121, // Auld Lang Syne
  1111, // Au clair de la lune
  60, // Bach: Prelude in D minor
  1153, // La Marseillaise
  5, // Bach: Prelude in C major
  75, // Minuet from Anna Magdalena's book
  37, // Satie: Gymnopédie No. 1
  504, // Schumann: Träumerei
  263, // Joplin: The Entertainer
  23, // Joplin: Maple Leaf Rag
  295, // Beethoven: Pathétique, Adagio
  1780, // Bach: Toccata and Fugue in D minor
  1534, // Bach: Air on the G string
  528, // Beethoven: Ode to Joy
  640, // Adam: Minuit, chrétiens (O Holy Night)
];

function pieceOf([number, place, title, composer, set, kind, licence, typesetter]: Line, commit: string, licences: string[]): Piece {
  return {
    id: `mutopia-${number}`,
    title,
    composer,
    set,
    poet: '',
    languages: [],
    kind,
    url: `https://raw.githubusercontent.com/MutopiaProject/MutopiaProject/${commit}/ftp/${place.split('/').map(encodeURIComponent).join('/')}`,
    fileName: `mutopia-${number}.ly`,
    // CC BY and CC BY-SA ask for the name and the licence
    credit: `${typesetter} · ${licences[licence]!.replace('CC-', 'CC ').replace(/-(\d)/, ' $1')} · Mutopia ${number}`,
  };
}

/** Pieces of the Mutopia Project: the well-known ones first, then by composer. Nothing is fetched. */
export const mutopia: Collection = {
  id: 'mutopia',
  name: 'Mutopia Project',
  address: 'https://www.mutopiaproject.org/',
  terms: 'source-mutopia.terms',
  songs: async () => {
    const { commit, licences, songs } = (await import('./pieces.json')).default;
    const all = (songs as unknown as Line[]).map((line) => pieceOf(line, commit, licences));
    const known = KNOWN.flatMap((number) => all.find((piece) => piece.id === `mutopia-${number}`) ?? []);
    return [...known, ...all.filter((piece) => !known.includes(piece))];
  },
};
