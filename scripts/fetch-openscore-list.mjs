// Writes the list of the OpenScore Lieder corpus into src/plugins/builtin/source-openscore/songs.json: what the page
// "Free songs" shows and searches. The scores stay on GitHub, at the commit the list was made from.
//
// Source: https://github.com/OpenScore/Lieder – licence CC0 (credited in NOTICE and docs/wiki/credits-and-legal.md). The
// tree says which files there are; data/scores.yaml has the poet and the language (some of its paths are out of date).
// Usage: node scripts/fetch-openscore-list.mjs
import { writeFileSync } from 'node:fs';

const REPO = 'OpenScore/Lieder';
async function get(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return response;
}

const { sha } = await (await get(`https://api.github.com/repos/${REPO}/commits/main`)).json();
const { tree, truncated } = await (await get(`https://api.github.com/repos/${REPO}/git/trees/${sha}?recursive=1`)).json();
if (truncated) {
  throw new Error('GitHub gave only a part of the tree');
}
const yaml = await (await get(`https://raw.githubusercontent.com/${REPO}/${sha}/data/scores.yaml`)).text();
/** Score id → its fields; two levels are all this needs of YAML. */
const about = new Map(
  yaml
    .split(/^(?=\d+:)/m)
    .map((block) => [parseInt(block, 10), Object.fromEntries([...block.matchAll(/^ {2}(\w+): (.+)$/gm)].map((m) => [m[1], m[2]]))]),
);

const songs = tree.flatMap(({ path }) => {
  const [, composer, set, title, id] = /^scores\/([^/]+)\/([^/]+)\/([^/]+)\/lc(\d+)\.mxl$/.exec(path) ?? [];
  const { language = '', lyricist = '' } = about.get(Number(id)) ?? {};
  return id ? [[Number(id), composer, set, title, language, lyricist]] : [];
});
writeFileSync(
  new URL('../src/plugins/builtin/source-openscore/songs.json', import.meta.url),
  `${JSON.stringify({ commit: sha, songs })}\n`,
);
console.log(`${songs.length} songs at ${sha}`);
