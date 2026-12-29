// Writes the list of free instruments into src/plugins/builtin/soundfonts/free.json: which files on GitHub each one is
// made of. The recordings stay there, at the commit the list was made from; the app fetches an instrument when asked to.
//
// Sources: https://github.com/sgossner/VSCO-2-CE and instruments of https://github.com/sfzinstruments – only those given
// away under CC0 or the Unlicense (credited in NOTICE and docs/wiki/credits-and-legal.md).
// Usage: node scripts/fetch-instruments-list.mjs
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

/** By key: repository, branch, who recorded it. */
const SOURCES = {
  vsco: ['sgossner/VSCO-2-CE', 'SFZ', 'Versilian Studios'],
  osiris: ['sfzinstruments/Osiris_Piano', 'main', 'Versilian Studios, Karoryfer Samples'],
  bear: ['sfzinstruments/karoryfer.bear-sax', 'master', 'Karoryfer Samples'],
  gogodze: ['sfzinstruments/karoryfer.gogodze-phu-vol-i', 'master', 'Karoryfer Samples'],
  ganjo: ['sfzinstruments/ganjo', 'main', 'itsclipping'],
  body: ['sfzinstruments/body_percussion', 'main', 'D. Smolken'],
  erhu: ['sfzinstruments/aliexpress-erhu', 'main', 'D. Smolken'],
  steel: ['sfzinstruments/jlearman.SteelDrum', 'main', 'Jeff Learman'],
};
/** The id (its names are in i18n), what it is, source, file – and whether only pro mode offers it: another way to play the same. */
const INSTRUMENTS = [
  ['piano', 'keys', 'osiris', 'Programs/01-natural.sfz'],
  ['organ', 'keys', 'vsco', 'OrganLoud.sfz'],
  ['organQuiet', 'keys', 'vsco', 'OrganQuiet.sfz'],
  ['violin', 'strings', 'vsco', 'SViolinVib.sfz'],
  ['violinShort', 'strings', 'vsco', 'SViolinSpic.sfz', 'pro'],
  ['violinPlucked', 'strings', 'vsco', 'SViolinPizz.sfz', 'pro'],
  ['violinTremolo', 'strings', 'vsco', 'SViolinTrem.sfz', 'pro'],
  ['violins', 'strings', 'vsco', 'ViolinEnsSusVib.sfz'],
  ['violinsShort', 'strings', 'vsco', 'ViolinEnsSpic.sfz', 'pro'],
  ['violinsPlucked', 'strings', 'vsco', 'ViolinEnsPizz.sfz', 'pro'],
  ['violinsTremolo', 'strings', 'vsco', 'ViolinEnsTrem.sfz', 'pro'],
  ['violas', 'strings', 'vsco', 'ViolaEnsSusVib.sfz'],
  ['violasShort', 'strings', 'vsco', 'ViolaEnsSpic.sfz', 'pro'],
  ['violasPlucked', 'strings', 'vsco', 'ViolaEnsPizz.sfz', 'pro'],
  ['violasTremolo', 'strings', 'vsco', 'ViolaEnsTrem.sfz', 'pro'],
  ['cellos', 'strings', 'vsco', 'CelloEnsSusVib.sfz'],
  ['cellosShort', 'strings', 'vsco', 'CelloEnsSpic.sfz', 'pro'],
  ['cellosPlucked', 'strings', 'vsco', 'CelloEnsPizz.sfz', 'pro'],
  ['cellosTremolo', 'strings', 'vsco', 'CelloEnsTrem.sfz', 'pro'],
  ['bass', 'strings', 'vsco', 'ContrabassSusVB.sfz'],
  ['bassPlucked', 'strings', 'vsco', 'ContrabassPizz.sfz'],
  ['bassShort', 'strings', 'vsco', 'ContrabassSpic.sfz', 'pro'],
  ['bassTremolo', 'strings', 'vsco', 'ContrabassTrem.sfz', 'pro'],
  ['erhu', 'strings', 'erhu', 'Programs/02-erhu_long.sfz'],
  ['harp', 'plucked', 'vsco', 'Harp.sfz'],
  ['banjo', 'plucked', 'ganjo', 'ganjo.sfz'],
  ['piccolo', 'wind', 'vsco', 'PiccoloSus.sfz'],
  ['flute', 'wind', 'vsco', 'FluteSusVib.sfz'],
  ['fluteShort', 'wind', 'vsco', 'FluteStac.sfz', 'pro'],
  ['oboe', 'wind', 'vsco', 'OboeSusVib.sfz'],
  ['oboeShort', 'wind', 'vsco', 'OboeStac.sfz', 'pro'],
  ['clarinet', 'wind', 'vsco', 'ClarinetSus.sfz'],
  ['clarinetShort', 'wind', 'vsco', 'ClarinetStac.sfz', 'pro'],
  ['bassoon', 'wind', 'vsco', 'BassoonVib.sfz'],
  ['bassoonShort', 'wind', 'vsco', 'BassoonStac.sfz', 'pro'],
  ['saxophone', 'wind', 'bear', 'Programs/2-solo-poly.sfz'],
  ['trumpet', 'brass', 'vsco', 'TrumpetSus.sfz'],
  ['trumpetShort', 'brass', 'vsco', 'TrumpetStac.sfz', 'pro'],
  ['trumpetMuted', 'brass', 'vsco', 'TrumpetHarmonMuteSus.sfz', 'pro'],
  ['horn', 'brass', 'vsco', 'FHornSus.sfz'],
  ['hornShort', 'brass', 'vsco', 'FHornStac.sfz', 'pro'],
  ['trombone', 'brass', 'vsco', 'TromboneSus.sfz'],
  ['tromboneShort', 'brass', 'vsco', 'TromboneStac.sfz', 'pro'],
  ['tuba', 'brass', 'vsco', 'TubaSus.sfz'],
  ['tubaShort', 'brass', 'vsco', 'TubaStac.sfz', 'pro'],
  ['glockenspiel', 'struck', 'vsco', 'Glockenspiel.sfz'],
  ['xylophone', 'struck', 'vsco', 'Xylophone.sfz'],
  ['marimba', 'struck', 'vsco', 'Marimba.sfz'],
  ['bells', 'struck', 'vsco', 'TubularBells.sfz'],
  ['timpani', 'struck', 'vsco', 'Timpani.sfz'],
  ['timpaniRolls', 'struck', 'vsco', 'TimpaniRolls.sfz', 'pro'],
  ['steelDrum', 'struck', 'steel', 'jSteelDrum.sfz'],
  ['cajon', 'drums', 'gogodze', 'Programs/Cajon.sfz'],
  ['body', 'drums', 'body', 'Programs/body.sfz'],
];

const json = async (address) => {
  const response = await fetch(address);
  if (!response.ok) {
    throw new Error(`${response.status} ${address}`);
  }
  return response.json();
};
const sources = Object.fromEntries(
  await Promise.all(
    Object.entries(SOURCES).map(async ([key, [repo, branch, by]]) => {
      const { sha } = await json(`https://api.github.com/repos/${repo}/commits/${branch}`);
      const { tree, truncated } = await json(`https://api.github.com/repos/${repo}/git/trees/${sha}?recursive=1`);
      if (truncated) {
        throw new Error(`Not all files of ${repo} are listed`);
      }
      return [key, { repo, sha, by, sizes: new Map(tree.filter((f) => f.type === 'blob').map((f) => [f.path, f.size])) }];
    }),
  ),
);

// read by our own reader: what a key press never plays is not in the list
const server = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, ws: false, watch: null } });
const { readSfzFiles } = await server.ssrLoadModule('/src/plugins/builtin/soundfonts/readSfz.ts');
const { readSfzText } = await server.ssrLoadModule('/src/plugins/builtin/soundfonts/sfzText.ts');
const SOUND = /\.(wav|flac|ogg|aiff?)$/i;

async function lineOf([id, kind, from, sfz, pro]) {
  const { repo, sha, sizes } = sources[from];
  const real = new Map([...sizes.keys()].map((path) => [path.toLowerCase(), path]));
  const textOf = async (path) => {
    const at = path.split('/').map(encodeURIComponent).join('/');
    return (await fetch(`https://raw.githubusercontent.com/${repo}/${sha}/${at}`)).text();
  };
  const included = new Set();
  await readSfzText(sfz, async (path) => real.has(path.toLowerCase()) && textOf(real.get(path.toLowerCase())), included);
  const used = new Set();
  const files = new Map(
    [...sizes.keys()]
      .filter((path) => path === sfz || included.has(path.toLowerCase()) || SOUND.test(path))
      .map((path) => [path, async () => (used.add(path), new Blob(SOUND.test(path) ? [] : [await textOf(path)]))]),
  );
  const font = await readSfzFiles(files, 0);
  // asked for only to see which files they are: empty ones cannot be read
  const samples = new Set(font.regions(font.presets[0]).map((region) => region.sample));
  await Promise.all(
    [...samples].map((sample) =>
      font
        .sample(sample)
        .data()
        .catch(() => {}),
    ),
  );
  const bytes = [...used].reduce((sum, path) => sum + sizes.get(path), 0);
  used.delete(sfz);
  return { id, kind, ...(pro ? { pro: true } : {}), from, sfz, bytes, files: [...used].sort() };
}
const instruments = await Promise.all(INSTRUMENTS.map(lineOf));
await server.close();
writeFileSync(
  new URL('../src/plugins/builtin/soundfonts/free.json', import.meta.url),
  `${JSON.stringify({ sources: Object.fromEntries(Object.entries(sources).map(([key, { repo, sha, by }]) => [key, { repo, sha, by }])), instruments })}\n`,
);
console.log(instruments.map((i) => `${i.id} ${(i.bytes / 1e6).toFixed(1)} MB, ${i.files.length + 1} files`).join('\n'));
