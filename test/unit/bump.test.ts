import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

/** `scripts/bump.mjs` on a small repository of its own: the app, one plugin, their changelogs, a git history. */
const SCRIPT = resolve('scripts/bump.mjs');
let dir = '';
const file = (path: string) => readFileSync(join(dir, path), 'utf8');
const put = (path: string, text: string) => {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), text);
};
const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir, stdio: 'ignore' });
const bump = (...args: string[]) => execFileSync('node', [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });
const version = () => JSON.parse(file('package.json')).version;
const plugin = () => /version: '([^']+)'/.exec(file('src/plugins/builtin/demo/index.ts'))![1];

function repository() {
  dir = mkdtempSync(join(tmpdir(), 'tonwerk-bump-'));
  put('package.json', '{ "version": "0.1.0" }\n');
  put('package-lock.json', '{ "version": "0.1.0", "packages": { "": { "version": "0.1.0" } } }\n');
  put(
    'CHANGELOG.md',
    `# Changelog

| Version | Date | In one sentence |
| --- | --- | --- |
| [0.1.0](#010--unreleased) | – | First |

| Plugin | 0.1.0 |
| --- | --- |
| [Demo](src/plugins/builtin/demo/CHANGELOG.md) (\`demo\`) | **1.0.0** |

## [0.1.0] – Unreleased

- First.
`,
  );
  put('src/plugins/builtin/demo/index.ts', "export const demo = { version: '1.0.0' };\n");
  put('src/plugins/builtin/demo/CHANGELOG.md', '# Changelog – Demo\n\n## [1.0.0] – Unreleased\n\n- First.\n');
  git('init', '-q');
  git('add', '.');
  git('commit', '-q', '-m', 'first');
}

afterEach(() => rmSync(dir, { recursive: true, force: true }));

// Real git and node processes: slower than a unit test, more so with all test files at once.
describe('npm run bump', { timeout: 30_000 }, () => {
  it('before the first release, versions stay where they are', () => {
    repository();
    bump('demo=minor');
    expect(version()).toBe('0.1.0');
    expect(plugin()).toBe('1.0.0');
  });

  it('after a release: dates its headings and opens the next version, once for several changes', () => {
    repository();
    git('tag', 'v0.1.0');
    bump('demo=minor');
    const changelog = file('CHANGELOG.md');
    expect(changelog).toMatch(/^## \[0\.1\.0\] – \d{4}-\d{2}-\d{2}$/m);
    expect(changelog).toMatch(/^## \[0\.2\.0\] – Unreleased$/m);
    expect(changelog).toContain('| [0.2.0](#020--unreleased) | – | … |');
    expect(changelog).toContain('| Plugin | 0.1.0 | 0.2.0 |');
    expect(changelog).toContain('(`demo`) | **1.0.0** | **1.1.0** |');
    expect(file('src/plugins/builtin/demo/CHANGELOG.md')).toMatch(/^## \[1\.0\.0\] – \d{4}-\d{2}-\d{2} · Tonwerk 0\.1\.0$/m);
    expect(file('src/plugins/builtin/demo/CHANGELOG.md')).toMatch(/^## \[1\.1\.0\] – Unreleased$/m);
    expect([version(), plugin(), JSON.parse(file('package-lock.json')).packages[''].version]).toEqual(['0.2.0', '1.1.0', '0.2.0']);

    // a second change before the next push: no new numbers, it is part of the open version
    bump('demo=patch');
    expect([version(), plugin()]).toEqual(['0.2.0', '1.1.0']);
    expect(file('CHANGELOG.md').match(/^## \[0\.2\.0\]/gm)).toHaveLength(1);

    // a bigger change raises the open version further
    bump('app=major');
    expect(version()).toBe('1.0.0');
    expect(file('CHANGELOG.md')).toMatch(/^## \[1\.0\.0\] – Unreleased$/m);
    expect(file('CHANGELOG.md')).toContain('| Plugin | 0.1.0 | 1.0.0 |');
  });

  it('after a real release: CRLF files, padded tables, and a plugin added after the tag stays open', () => {
    repository();
    git('tag', 'v0.1.0');
    // a plugin that came after the release
    put('src/plugins/builtin/fresh/index.ts', "export const fresh = { version: '1.0.0' };\n");
    put('src/plugins/builtin/fresh/CHANGELOG.md', '# Changelog – Fresh\n\n## [1.0.0] – Unreleased\n\n- New.\n');
    // Windows line ends and padded columns, as a formatter and core.autocrlf leave them
    const padded = file('CHANGELOG.md')
      .replace('| [0.1.0](#010--unreleased) | – | First |', '| [0.1.0](#010--unreleased)    | –    | First |')
      .replace(
        '(`demo`) | **1.0.0** |',
        '(`demo`) | **1.0.0** |\n| [Fresh](src/plugins/builtin/fresh/CHANGELOG.md) (`fresh`) | **1.0.0** |',
      );
    put('CHANGELOG.md', padded.replaceAll('\n', '\r\n'));

    bump('fresh=minor');
    const changelog = file('CHANGELOG.md');
    expect(changelog).toMatch(/^## \[0\.1\.0\] – \d{4}-\d{2}-\d{2}\r?$/m);
    expect(changelog).toMatch(/\[0\.1\.0\]\(#010--\d{4}-\d{2}-\d{2}\)\s*\| \d{4}-\d{2}-\d{2} \|/);
    expect(changelog).toContain('| [0.2.0](#020--unreleased) | – | … |');
    expect(file('src/plugins/builtin/demo/CHANGELOG.md')).toMatch(/^## \[1\.0\.0\] – \d{4}-\d{2}-\d{2} · Tonwerk 0\.1\.0$/m);
    // not part of 0.1.0: not dated, still its first version
    expect(file('src/plugins/builtin/fresh/CHANGELOG.md')).toMatch(/^## \[1\.0\.0\] – Unreleased$/m);
    expect(/version: '([^']+)'/.exec(file('src/plugins/builtin/fresh/index.ts'))![1]).toBe('1.0.0');
    expect(changelog).toContain('(`fresh`) | **1.0.0** | **1.0.0** |');
  });

  it('a plugin package: raises the version in its package.json and its manifest', () => {
    repository();
    put('plugins/pkg/package.json', `${JSON.stringify({ name: 'Pkg', version: '1.0.0', tonwerk: { id: 'pkg' } }, null, 2)}\n`);
    put('plugins/pkg/src/index.ts', "export const pkg = { version: '1.0.0' };\n");
    put('plugins/pkg/CHANGELOG.md', '# Changelog – Pkg\n\n## [1.0.0] – 2026-12-01 · Tonwerk 0.1.0\n\n- First.\n');
    bump('pkg=minor');
    expect(JSON.parse(file('plugins/pkg/package.json')).version).toBe('1.1.0');
    expect(file('plugins/pkg/src/index.ts')).toContain("version: '1.1.0'");
    expect(file('plugins/pkg/CHANGELOG.md')).toMatch(/^## \[1\.1\.0\] – Unreleased$/m);
  });

  it('a plugin package released on its own (tag <id>-v<version>): dates that version and opens the next', () => {
    repository();
    put('plugins/pkg/package.json', `${JSON.stringify({ name: 'Pkg', version: '1.0.0', tonwerk: { id: 'pkg' } }, null, 2)}\n`);
    put('plugins/pkg/src/index.ts', "export const pkg = { version: '1.0.0' };\n");
    put('plugins/pkg/CHANGELOG.md', '# Changelog – Pkg\n\n## [1.0.0] – Unreleased\n\n- First.\n');
    git('add', '.');
    git('commit', '-q', '-m', 'pkg');
    git('tag', 'pkg-v1.0.0');
    bump('pkg=patch');
    expect(JSON.parse(file('plugins/pkg/package.json')).version).toBe('1.0.1');
    expect(file('plugins/pkg/CHANGELOG.md')).toMatch(/^## \[1\.0\.0\] – \d{4}-\d{2}-\d{2}$/m);
    expect(file('plugins/pkg/CHANGELOG.md')).toMatch(/^## \[1\.0\.1\] – Unreleased$/m);
  });

  it('refuses unknown names and levels', () => {
    repository();
    expect(() => bump('nope=minor')).toThrow();
    expect(() => bump('demo=huge')).toThrow();
  });
});
