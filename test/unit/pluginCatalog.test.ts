import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { builtinPlugins } from '@/plugins';
// @ts-expect-error – a plain Node script without types
import { build, newest, readCommunity, readPlugins } from '../../scripts/plugin-catalog.mjs';

interface Entry {
  id: string;
  version: string;
  package: string;
  source: string;
  name: { en: string; de: string };
  description: { en: string; de: string };
  permissions: string[];
  dependsOn: string[];
  url: string;
  icon: string;
  screenshot: string | null;
}

const temp = (name: string) => mkdtempSync(join(tmpdir(), `tonwerk-${name}-`));
const put = (path: string, text: string) => {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
};

/** `scripts/plugin-catalog.mjs`: the catalog of the plugins to install – the packages in plugins/ and the community's. */
describe('plugin catalog', () => {
  const site = temp('catalog');
  afterAll(() => rmSync(site, { recursive: true, force: true }));
  // two packages released (their folders unpacked as CI does), the others not
  put(join(site, 'plugins/keys/latest/package.json'), JSON.stringify({ version: '1.4.0' }));
  put(join(site, 'plugins/setlists/latest/package.json'), JSON.stringify({ version: '1.0.0' }));
  const catalog = build(site, 'owner/tonwerk') as { plugins: Entry[]; packages: { id: string }[] };

  it('reads every package as the app loads it: id, package, permissions, dependencies, texts', () => {
    const folders = readdirSync('plugins', { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== 'example');
    const read = readPlugins() as Entry[];
    expect(read.map(({ id }) => id)).toEqual(folders.map(({ name }) => name).sort());
    for (const entry of read) {
      const { manifest } = builtinPlugins.find((plugin) => plugin.manifest.id === entry.id)!;
      expect({ package: entry.package, permissions: entry.permissions, dependsOn: entry.dependsOn }, entry.id).toEqual({
        package: manifest.package ?? 'shared',
        permissions: manifest.permissions ?? [],
        dependsOn: manifest.dependsOn ?? [],
      });
      expect([entry.name.en, entry.name.de, entry.description.en, entry.description.de].every(Boolean), entry.id).toBe(true);
    }
  });

  it('lists only released packages, in their released version, with the address to install from, icon and picture', () => {
    expect(catalog.plugins.map(({ id, version, url, source }) => ({ id, version, url, source }))).toEqual([
      { id: 'keys', version: '1.4.0', url: 'plugins/keys/latest/', source: 'tonwerk' },
      { id: 'setlists', version: '1.0.0', url: 'plugins/setlists/latest/', source: 'tonwerk' },
    ]);
    const keys = catalog.plugins[0]!;
    expect(readFileSync(join(site, keys.icon), 'utf8')).toContain('<svg');
    expect(readFileSync(join(site, keys.screenshot!)).length).toBeGreaterThan(0);
    expect(catalog.packages.map(({ id }) => id)).toContain('riffwerk');
    expect(JSON.parse(readFileSync(join(site, 'plugins/index.json'), 'utf8')).repository).toBe('owner/tonwerk');
  });

  it('takes community plugins with an id, a name and an https address – nothing else', () => {
    const root = temp('community');
    put(
      join(root, 'plugins/community.json'),
      JSON.stringify([
        { id: 'drum-kit', name: { en: 'Drum kit', de: 'Schlagzeug' }, url: 'https://example.org/drum-kit', author: 'Someone' },
      ]),
    );
    expect(readCommunity(root)).toEqual([
      expect.objectContaining({
        id: 'drum-kit',
        source: 'community',
        name: { en: 'Drum kit', de: 'Schlagzeug' },
        url: 'https://example.org/drum-kit/',
      }),
    ]);
    const bad = [
      { id: 'x', name: 'X', url: 'http://example.org/x' },
      { id: 'Bad Id', name: 'X', url: 'https://example.org/' },
      { id: 'x', url: 'https://example.org/' },
    ];
    for (const entry of bad) {
      put(join(root, 'plugins/community.json'), JSON.stringify([entry]));
      expect(() => readCommunity(root)).toThrow(/community\.json/);
    }
    rmSync(root, { recursive: true, force: true });
  });

  it('the community list of this repository is valid', () => {
    expect(() => readCommunity()).not.toThrow();
  });

  it('gives every plugin of the app an icon of its own (placeholders show the general one)', () => {
    const without = builtinPlugins
      .filter(({ manifest }) => manifest.version !== '0.0.0' && !manifest.icon)
      .map(({ manifest }) => manifest.id);
    expect(without).toEqual([]);
  });

  it('finds the newest version of each package among the release tags, not the app', () => {
    expect(newest(['v0.4.0', 'keys-v1.0.0', 'keys-v1.10.0', 'keys-v1.9.2', 'chord-library-v1.0.1', 'junk'])).toEqual({
      keys: '1.10.0',
      'chord-library': '1.0.1',
    });
  });
});
