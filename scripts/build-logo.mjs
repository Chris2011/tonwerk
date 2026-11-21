// Builds the Tonwerk logo: a treble clef and the letters "Tw" on a five-line staff; the lower end of
// the T carries a note head that sits on the bottom line (E4).
//
// Writes one file, src/shell/logo.svg: the favicon and the header logo (inlined by AppLogo.vue).
// Colours use the theme variables with the amber tile as fallback, so the same file follows the theme
// inside the page and stays amber as a favicon. Usage: node scripts/build-logo.mjs
//
// Fonts: Fredoka 600 (letters, OFL) and Bravura (treble clef, SMuFL, OFL – @vexflow-fonts/bravura).
// opentype.js 2 produces NaN coordinates when a path is built with an offset, so every glyph is built
// at the origin and moved with `transform`.
import { readFileSync, writeFileSync } from 'node:fs';
// opentype.js is CommonJS for Node: only the default import works at runtime; the linter reads its ESM types.
// oxlint-disable-next-line import/default
import opentype from 'opentype.js';

const SIZE = 64;
const STAFF = { top: 20, gap: 6, x1: 5, x2: 59 }; // five lines: 20, 26, 32, 38, 44
const LINES = [0, 1, 2, 3, 4].map((i) => STAFF.top + i * STAFF.gap);
const E_LINE = LINES[4]; // bottom line
const G_LINE = LINES[3]; // the treble clef curls around it
const CLEF_X = 6;
const LETTERS_X = 24.5;
const LETTERS_WIDTH = 31;
const HEAD = { rx: 3.4, ry: 2.5, rotate: -20 };

const load = (url) => {
  const b = readFileSync(new URL(url, import.meta.url));
  // oxlint-disable-next-line import/no-named-as-default-member
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const fredoka = load('../node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff');
const bravura = load('../node_modules/@vexflow-fonts/bravura/bravura.otf');

const pathData = (path) => {
  const d = path.toPathData(2);
  if (d.includes('NaN')) {
    throw new Error('Path data contains NaN');
  }
  return d;
};
const round = (n) => Math.round(n * 100) / 100;

// Treble clef: one SMuFL staff space is 250 units, so font size = 4 staff spaces in px.
const clefGlyph = bravura.charToGlyph(String.fromCodePoint(0xe050));
const clef = { d: pathData(clefGlyph.getPath(0, 0, (STAFF.gap * bravura.unitsPerEm) / 250)), transform: `translate(${CLEF_X} ${G_LINE})` };

// Letters: scaled to the target width, baseline on the E line.
const probe = fredoka.getPath('Tw', 0, 0, 100);
const probeBox = probe.getBoundingBox();
const scale = LETTERS_WIDTH / (probeBox.x2 - probeBox.x1);
const lettersPath = fredoka.getPath('Tw', 0, 0, 100 * scale);
const dx = LETTERS_X - probeBox.x1 * scale;
const letters = { d: pathData(lettersPath), transform: `translate(${round(dx)} ${E_LINE})` };

// Lower ends: points near the baseline, grouped into the T stem and the two valleys of the w.
const bottom = probe.commands
  .filter((c) => 'y' in c && c.y > probeBox.y2 - 3)
  .map((c) => c.x)
  .sort((a, b) => a - b);
const groups = [];
for (const x of bottom) {
  const last = groups.at(-1);
  if (last && x - last.at(-1) < 8) {
    last.push(x);
  } else {
    groups.push([x]);
  }
}
if (groups.length !== 3) {
  throw new Error(`Expected 3 lower ends (T, w, w), found ${groups.length}`);
}
const toTile = (x) => round(dx + x * scale);
const [stem] = groups;
// Only the T gets a note head; a stem-up note has its stem on the right side of the head.
const noteHeads = [{ cx: round(toTile(stem.at(-1)) - HEAD.rx + 0.6), cy: E_LINE, ...HEAD }];

const tile = 'var(--color-primary, url(#tw-logo-tile))';
const ink = 'var(--color-primary-content, #1a1309)';
const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">`,
  '<defs><linearGradient id="tw-logo-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8b84a"/><stop offset="1" stop-color="#e8890c"/></linearGradient></defs>',
  `<rect width="${SIZE}" height="${SIZE}" rx="16" style="fill: ${tile}"/>`,
  `<g style="stroke: ${ink}" stroke-width="1.5" stroke-linecap="round" opacity="0.35">`,
  ...LINES.map((y) => `<line x1="${STAFF.x1}" y1="${y}" x2="${STAFF.x2}" y2="${y}"/>`),
  '</g>',
  `<g style="fill: ${ink}">`,
  `<path d="${clef.d}" transform="${clef.transform}"/>`,
  `<path d="${letters.d}" transform="${letters.transform}"/>`,
  ...noteHeads.map((h) => `<ellipse cx="${h.cx}" cy="${h.cy}" rx="${h.rx}" ry="${h.ry}" transform="rotate(${h.rotate} ${h.cx} ${h.cy})"/>`),
  '</g></svg>',
  '',
].join('\n');
writeFileSync(new URL('../src/shell/logo.svg', import.meta.url), svg);

console.log('logo written', { heads: noteHeads.map((h) => h.cx), lettersRight: round(dx + probeBox.x2 * scale) });
