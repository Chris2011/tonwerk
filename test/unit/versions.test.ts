import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Versions stay in step (CONTRIBUTING.md › Releases): the app's version in package.json is the newest section of
 * CHANGELOG.md, every built-in plugin's manifest version the newest section of its own changelog, and every plugin
 * has its row in the plugin table of CHANGELOG.md. `npm run version` keeps them so.
 */
const read = (path: string) => readFileSync(path, 'utf8');
const newest = (changelog: string) => /^## \[([^\]]+)\]/m.exec(changelog)?.[1];
const ROOT = 'src/plugins/builtin';
// Placeholders of planned features have no version of their own.
const plugins = readdirSync(ROOT).filter((folder) => folder !== 'planned');

describe('versions', () => {
  it('the app: package.json, package-lock.json and the newest section of CHANGELOG.md agree', () => {
    const { version } = JSON.parse(read('package.json'));
    expect(JSON.parse(read('package-lock.json')).version).toBe(version);
    expect(newest(read('CHANGELOG.md'))).toBe(version);
  });

  it.each(plugins)('plugin %s: its manifest version is the newest section of its changelog', (folder) => {
    const manifest = /version: '([^']+)'/.exec(read(`${ROOT}/${folder}/index.ts`))?.[1];
    expect(existsSync(`${ROOT}/${folder}/CHANGELOG.md`)).toBe(true);
    expect(newest(read(`${ROOT}/${folder}/CHANGELOG.md`))).toBe(manifest);
  });

  // plugin packages (plugins/<id>/): package.json, the manifest in src/index.ts and the changelog agree
  const packages = readdirSync('plugins').filter((folder) => existsSync(`plugins/${folder}/package.json`));
  it.each(packages)('package %s: package.json, its manifest and its changelog agree', (folder) => {
    const { version } = JSON.parse(read(`plugins/${folder}/package.json`));
    expect(/version: '([^']+)'/.exec(read(`plugins/${folder}/src/index.ts`))?.[1]).toBe(version);
    expect(newest(read(`plugins/${folder}/CHANGELOG.md`))).toBe(version);
  });

  it('every plugin has its row in the plugin table of CHANGELOG.md', () => {
    const changelog = read('CHANGELOG.md');
    expect([...plugins, ...packages].filter((folder) => !changelog.includes(`(\`${folder}\``))).toEqual([]);
  });
});
