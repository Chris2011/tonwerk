import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { builtinPlugins } from '@/plugins';
// @ts-expect-error – a plain Node script without types
import { build } from '../../scripts/plugin-catalog.mjs';

interface Entry {
  id: string;
  version: string;
  package: string;
  name: { en: string; de: string };
  description: { en: string; de: string };
  permissions: string[];
  dependsOn: string[];
  screenshot: string | null;
  icon: string;
}

/** `scripts/plugin-catalog.mjs` reads the manifests as text: what it finds must be what the app loads. */
describe('plugin catalog', () => {
  const site = mkdtempSync(join(tmpdir(), 'tonwerk-catalog-'));
  afterAll(() => rmSync(site, { recursive: true, force: true }));
  const catalog = build(site, 'owner/tonwerk') as { plugins: Entry[]; packages: { id: string }[] };
  // the example and the remote API are for development only
  const listed = builtinPlugins.filter(({ manifest }) => !['example', 'remote-api'].includes(manifest.id) && manifest.version !== '0.0.0');

  it('lists every plugin the app ships, with its manifest', () => {
    expect(
      catalog.plugins.map(({ id, version, package: pkg, permissions, dependsOn }) => ({ id, version, pkg, permissions, dependsOn })),
    ).toEqual(
      listed
        .map(({ manifest }) => ({
          id: manifest.id,
          version: manifest.version,
          pkg: manifest.package ?? 'shared',
          permissions: manifest.permissions ?? [],
          dependsOn: manifest.dependsOn ?? [],
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    );
  });

  it('gives every plugin of the app an icon of its own (placeholders show the general one)', () => {
    const without = builtinPlugins
      .filter(({ manifest }) => manifest.version !== '0.0.0' && !manifest.icon)
      .map(({ manifest }) => manifest.id);
    expect(without).toEqual([]);
  });

  it('has a name and description in every language, the icons and the screenshots', () => {
    for (const plugin of catalog.plugins) {
      expect([plugin.name.en, plugin.name.de, plugin.description.en, plugin.description.de].every(Boolean), plugin.id).toBe(true);
    }
    expect(catalog.packages.map(({ id }) => id)).toContain('riffwerk');
    const tuner = catalog.plugins.find(({ id }) => id === 'tuner')!;
    expect(readFileSync(join(site, tuner.screenshot!)).length).toBeGreaterThan(0);
    for (const plugin of catalog.plugins) {
      expect(readFileSync(join(site, plugin.icon), 'utf8'), plugin.id).toContain('<svg');
    }
    expect(JSON.parse(readFileSync(join(site, 'plugins/index.json'), 'utf8')).repository).toBe('owner/tonwerk');
  });
});
