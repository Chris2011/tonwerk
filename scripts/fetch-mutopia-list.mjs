// Writes the list of the Mutopia Project's pieces into plugins/source-mutopia/src/pieces.json: what the
// plugin puts on the page "Free songs". The scores stay on GitHub, at the commit the list was made from.
//
// Source: https://github.com/MutopiaProject/MutopiaProject – every piece has a licence of its own (public domain, CC0, CC BY
// or CC BY-SA), kept in the list with the person who typeset it (credited in NOTICE and docs/wiki/credits-and-legal.md).
// Taken are pieces of one file that Tonwerk reads as they are meant (readsWell); nothing of the checkout is run.
// Usage: git clone --depth 1 https://github.com/MutopiaProject/MutopiaProject <folder>
//        node scripts/fetch-mutopia-list.mjs <folder>
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';

const root = process.argv[2];
if (!root) {
  throw new Error('Which folder is the checkout of MutopiaProject in?');
}
const commit = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const LICENCES = ['Public Domain', 'CC0-1.0', 'CC-BY-4.0', 'CC-BY-SA-4.0', 'CC-BY-3.0', 'CC-BY-SA-3.0'];
const KINDS = [
  ['guitar', /^(?:classical guitar|guitar|2 guitars|guitar duet|(?:lute|vihuela), guitar)$/i],
  ['piano', /^(?:piano|pianoforte|clavier|harpsichord(?:, ?(?:piano|clavichord)){0,2})$/i],
  ['organ', /^(?:organ|piano, orgue)$/i],
  ['choir', /choir|satb|^voices? \((?!bass)[satb]{2,}\)|^3 soprani/i],
  ['japanese', /koto|shamisen|shakuhachi/i],
  ['voice', /^(?:voice|vocal)(?: \([a-z/]+\))?(?:(?:,| and) piano)?$/i],
  ['bowed', /^(?:violine?s?|viola|cello|,| |and)+$/i],
  ['wind', /^(?!.*(?:voice|soprano)).*(?:flute|recorder|clarinet|oboe|trumpet|brass)/i],
  // what is left, most of it singing with strings
  ['ensemble', /./],
];
/** Names the files write short, in capitals, as a drawing or not at all, by Mutopia's short name. */
const NAMES = {
  AbtF: 'Franz Abt',
  AguadoD: 'Dionisio Aguado',
  AlyabyevA: 'Alexander Alyabyev',
  Anonymous: 'Anonymous',
  ArchangelskyA: 'Alexander Archangelsky',
  ArneT: 'Thomas Arne',
  BeethovenLv: 'Ludwig van Beethoven',
  BortnianskyD: 'Dmitry Bortniansky',
  BourgeoisL: 'Loys Bourgeois',
  ChopinFF: 'Frédéric Chopin',
  CrottiA: 'Arcangelo Crotti',
  CzernyC: 'Carl Czerny',
  DussekJL: 'Jan Ladislav Dussek',
  EllorJ: 'James Ellor',
  FarinelM: 'Michel Farinel',
  FranckC: 'César Franck',
  FriedrichII: 'Friedrich II.',
  GiordanoG: 'Giuseppe Giordani',
  GobbaertsL: 'Louis Gobbaerts',
  HandelGF: 'Georg Friedrich Händel',
  HasseJA: 'Johann Adolf Hasse',
  HattonJ: 'John Hatton',
  HoretzkyF: 'Felix Horetzky',
  HullahJ: 'John Hullah',
  JarmanT: 'Thomas Jarman',
  KnjzeF: 'Frantisek Max Knjze',
  KopylovA: 'Alexander Kopylov',
  KuhnauJ: 'Johann Kuhnau',
  LeoL: 'Leonardo Leo',
  LisztF: 'Franz Liszt',
  MatiegkaWT: 'Wenzel Thomas Matiegka',
  MinkusLA: 'Ludwig Minkus',
  PeaseAH: 'A. H. Pease',
  PorporaN: 'Nicola Porpora',
  PresJd: 'Josquin des Prez',
  PriuliG: 'Giovanni Priuli',
  'Rimsky-KorsakovN': 'Nikolai Rimsky-Korsakov',
  SancesGF: 'Giovanni Felice Sances',
  SardainL: 'Ludovic Sardain',
  SchulzJAP: 'Johann Abraham Peter Schulz',
  ScriabinA: 'Alexander Scriabin',
  SousaJP: 'John Philip Sousa',
  StainerJ: 'John Stainer',
  StetsenkoK: 'Kyrylo Stetsenko',
  TchaikovskyPI: 'Pyotr Ilyich Tchaikovsky',
  TownerDB: 'Daniel B. Towner',
  Traditional: 'Traditional',
  VerdiG: 'Giuseppe Verdi',
  VivaldiA: 'Antonio Vivaldi',
  WorrallH: 'H. Worrall',
  ZanoniM: 'Michele Zanoni',
};
/** Read an octave lower than Mutopia's own MIDI file, by Mutopia's number. */
const WRONG = [22];

/** Movements whose file names only the work, by Mutopia's number. */
const MOVEMENTS = { 1466: 'Fuga', 1467: 'Largo', 1468: 'Allegro assai' };

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { readsWell } = await server.ssrLoadModule('/plugins/format-lilypond/src/readsWell.ts');

const files = readdirSync(join(root, 'ftp'), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && e.name.endsWith('.ly'))
  .map((e) => ({ folder: e.parentPath, path: join(e.parentPath, e.name) }));
const inFolder = Map.groupBy(files, (f) => f.folder);
const alone = files.filter((f) => inFolder.get(f.folder).length === 1);

const clean = (text) => text.replace(/\\(.)/g, '$1').replace(/\s+/g, ' ').trim();
const pieces = alone.flatMap(({ path }) => {
  const text = new TextDecoder().decode(readFileSync(path));
  const header = Object.fromEntries([...text.matchAll(/^\s*(\w+)\s*=\s*"((?:[^"\\]|\\.)*)"/gm)].map((m) => [m[1], clean(m[2])]).reverse());
  const place = path.slice(join(root, 'ftp').length + 1).replaceAll('\\', '/');
  return [{ text, header, place, code: place.split('/')[0] }];
});

/** Each composer's name as most of the files write it, without years. */
const names = new Map();
for (const { header, code } of pieces) {
  const name = (header.composer ?? '').replace(/\s*[([,]?\s*(?:c\.|ca\.|born|b\.)?\s*\d{4}.*$/, '').trim();
  if (/^\p{L}[\p{L}.'’ -]+$/u.test(name) && name.includes(' ')) {
    const count = names.get(code) ?? new Map();
    names.set(code, count.set(name, (count.get(name) ?? 0) + 1));
  }
}
const composerOf = (code) =>
  NAMES[code] ?? [...(names.get(code) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? code.replace(/^(.*?)([A-Z][A-Za-z]?)$/, '$2 $1');

const songs = pieces.flatMap(({ text, header, place, code }) => {
  const kind = KINDS.find(([, pattern]) => pattern.test(header.mutopiainstrument ?? ''))?.[0];
  const licence = LICENCES.indexOf(header.license ?? header.copyright);
  const title = (header.mutopiatitle || header.title || '').replace(/\.$/, '').replaceAll(' ,', ',');
  // names, never addresses
  const by = (header.maintainer ?? '').replace(/\s*[<(]?\S+(?:@| at )\S+[>)]?/g, '').trim();
  const number = /-(\d+)$/.exec(header.footer ?? '')?.[1];
  if (WRONG.includes(Number(number)) || !kind || licence < 0 || !title || !number || !by || /\ufffd/.test(title + by) || !readsWell(text)) {
    return [];
  }
  const opus = header.opus && !title.includes(header.opus) ? header.opus : '';
  return [[Number(number), place, title, composerOf(code), opus.includes('\ufffd') ? '' : opus, kind, licence, by]];
});
await server.close();
// movements the files call the same, told apart by what they add
const same = new Map();
songs.forEach((song) => same.set(song[2] + song[3], (same.get(song[2] + song[3]) ?? 0) + 1));
for (const song of songs) {
  if (MOVEMENTS[song[0]]) {
    song[2] += ` ${MOVEMENTS[song[0]]}`;
  } else if (same.get(song[2] + song[3]) > 1 && /^(?:BWV|Op\.)/.test(song[4])) {
    song[2] += `, ${song[4]}`;
    song[4] = '';
  }
}
songs.sort((a, b) => a[3].localeCompare(b[3], 'en') || a[1].localeCompare(b[1], 'en', { numeric: true }));
writeFileSync(
  new URL('../plugins/source-mutopia/src/pieces.json', import.meta.url),
  `${JSON.stringify({ commit, licences: LICENCES, songs })}\n`,
);
console.log(`${songs.length} pieces at ${commit}`);
