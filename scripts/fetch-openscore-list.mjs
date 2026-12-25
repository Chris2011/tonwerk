// Writes the lists of the two OpenScore corpora into src/plugins/builtin/source-openscore/: what the page "Free songs"
// shows and searches. The scores stay on GitHub, at the commit a list was made from.
//
// Sources: https://github.com/OpenScore/Lieder (songs.json) and https://github.com/OpenScore/StringQuartets (quartets.json)
// – licence CC0 (credited in NOTICE and docs/wiki/credits-and-legal.md). The tree says which files there are; the data
// folder has the poet and the language of a song (some of its paths are out of date) and the names of the quartets.
// Usage: node scripts/fetch-openscore-list.mjs
import { writeFileSync } from 'node:fs';

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return response;
}

/** A corpus as it is now: its commit, the paths of its files, one file of its data folder as text. */
async function corpus(name, data) {
  const { sha } = await (await get(`https://api.github.com/repos/OpenScore/${name}/commits/main`)).json();
  const { tree, truncated } = await (await get(`https://api.github.com/repos/OpenScore/${name}/git/trees/${sha}?recursive=1`)).json();
  if (truncated) {
    throw new Error('GitHub gave only a part of the tree');
  }
  const text = await (await get(`https://raw.githubusercontent.com/OpenScore/${name}/${sha}/data/${data}`)).text();
  return { sha, paths: tree.map(({ path }) => path), text };
}

function write(file, commit, songs) {
  writeFileSync(new URL(`../src/plugins/builtin/source-openscore/${file}`, import.meta.url), `${JSON.stringify({ commit, songs })}\n`);
  console.log(`${file}: ${songs.length} at ${commit}`);
}

const lieder = await corpus('Lieder', 'scores.yaml');
/** Score id → its fields; two levels are all this needs of YAML. */
const about = new Map(
  lieder.text
    .split(/^(?=\d+:)/m)
    .map((block) => [parseInt(block, 10), Object.fromEntries([...block.matchAll(/^ {2}(\w+): (.+)$/gm)].map((m) => [m[1], m[2]]))]),
);
const songs = lieder.paths.flatMap((path) => {
  const [, composer, set, title, id] = /^scores\/([^/]+)\/([^/]+)\/([^/]+)\/lc(\d+)\.mxl$/.exec(path) ?? [];
  const { language = '', lyricist = '' } = about.get(Number(id)) ?? {};
  return id ? [[Number(id), composer, set, title, language, lyricist]] : [];
});
write('songs.json', lieder.sha, songs);

const quartets = await corpus('StringQuartets', 'scores.tsv');
const rows = quartets.text
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((row) => row.split('\t'));
const scores = quartets.paths.flatMap((path) => {
  const [, composer, folder, id] = /^scores\/([^/]+)\/([^/]+)\/sq(\d+)\.mxl$/.exec(path) ?? [];
  const row = rows.find((r) => r[0] === id);
  if (!id || !row) {
    return [];
  }
  // a work of several scores: the table has its movements in order (the numbers of the scores are not)
  const parts = rows.filter((r) => r[1] === row[1] && quartets.paths.includes(`scores/${composer}/${folder}/sq${r[0]}.mxl`));
  return [[Number(id), composer, folder, row[2], parts.length > 1 ? parts.indexOf(row) + 1 : 0]];
});
write(
  'quartets.json',
  quartets.sha,
  scores.sort((a, b) => a[1].localeCompare(b[1], 'en') || a[3].localeCompare(b[3], 'en', { numeric: true }) || a[4] - b[4]),
);
