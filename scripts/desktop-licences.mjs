// Collects the licences of the Rust crates inside the desktop app into src-tauri/third-party-licences.txt, which the
// installers bring along. Runs before every desktop build (tauri.conf.json, beforeBuildCommand).
// Usage: node scripts/desktop-licences.mjs
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('../src-tauri/', import.meta.url));
const json = execFileSync('cargo', ['metadata', '--format-version', '1', '--locked'], {
  cwd: folder,
  maxBuffer: 2 ** 28,
  stdio: ['ignore', 'pipe', 'inherit'],
});
const crates = JSON.parse(json).packages.filter((crate) => crate.source);

/** Who uses a text: many crates have the very same one. */
const texts = new Map();
for (const { name, version, license, manifest_path: manifest } of crates) {
  const files = readdirSync(dirname(manifest)).filter(
    (file) => /^(licen[cs]e|copying|notice|unlicense)/i.test(file) && !/\.rs$/i.test(file),
  );
  for (const file of files) {
    let text;
    try {
      text = readFileSync(join(dirname(manifest), file), 'utf8')
        .replaceAll('\r\n', '\n')
        .trim();
    } catch {
      continue; // a folder of that name
    }
    texts.set(text, [...(texts.get(text) ?? []), `${name} ${version} (${license})`]);
  }
}
const list = crates.map(
  ({ name, version, license, repository }) => `${name} ${version} – ${license ?? 'see its repository'} – ${repository ?? ''}`,
);
const parts = [...texts].map(([text, users]) => `${[...new Set(users)].join('\n')}\n\n${text}`);
writeFileSync(
  join(folder, 'third-party-licences.txt'),
  [`Rust crates in the desktop app of Tonwerk\n\n${list.join('\n')}`, ...parts].join(`\n\n${'='.repeat(80)}\n\n`),
);
console.log(`${crates.length} crates, ${texts.size} licence texts`);
