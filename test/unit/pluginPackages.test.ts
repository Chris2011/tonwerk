import { describe, expect, it } from 'vitest';
import { PluginHost } from '@/plugin-host/host';
import { createInstalledPackages } from '@/plugin-host/installedPackages';
import { folderUrl, readPackage } from '@/plugin-host/pluginPackages';
import { linkShared, shimSource } from '@/plugin-host/sharedModules';
import { TonwerkDb } from '@/shared/storage/db';

const BASE = 'https://example.org/tonwerk/plugins/hello/latest/';
const PACKAGE = { name: 'Hello', version: '1.2.0', tonwerk: { id: 'hello', main: 'plugin.js', permissions: ['midi'] } };
const CODE = 'import{ref as e}from"vue";import{AppError}from "@/plugin-api";export default {};';
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20"/></svg>';

/** A web server with these files (address → body); everything else is 404. */
function server(files: Record<string, unknown>) {
  const asked: string[] = [];
  const fetcher = async (url: string) => {
    asked.push(url);
    const body = files[url];
    return {
      ok: body !== undefined,
      status: body === undefined ? 404 : 200,
      text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
      json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
    };
  };
  return { fetcher, asked };
}

describe('plugin packages', () => {
  it('takes the folder of an address, with or without package.json, and only web addresses', () => {
    expect(folderUrl(' https://example.org/a/b ')).toBe('https://example.org/a/b/');
    expect(folderUrl('https://example.org/a/b/package.json?x=1#y')).toBe('https://example.org/a/b/');
    expect(() => folderUrl('javascript:alert(1)')).toThrow(expect.objectContaining({ code: 'plugin.invalidAddress' }));
    expect(() => folderUrl('not an address')).toThrow(expect.objectContaining({ code: 'plugin.invalidAddress' }));
  });

  it('reads package.json – id, name, version, main, permissions – without running anything', async () => {
    const { fetcher, asked } = server({ [`${BASE}package.json`]: PACKAGE });
    expect(await readPackage(BASE, fetcher)).toEqual({
      url: BASE,
      id: 'hello',
      name: 'Hello',
      version: '1.2.0',
      main: 'plugin.js',
      permissions: ['midi'],
    });
    expect(asked).toEqual([`${BASE}package.json`]);
  });

  it('refuses what is no plugin package: no tonwerk field, a bad id, a main outside the folder, unknown permissions', async () => {
    const bad = [
      { name: 'x', version: '1.0.0' },
      { version: '1.0.0', tonwerk: { id: 'Bad Id' } },
      { version: '1.0.0', tonwerk: { id: 'x', main: '../../evil.js' } },
      { version: '1.0.0', tonwerk: { id: 'x', main: 'https://evil.example/x.js' } },
      { version: '1.0.0', tonwerk: { id: 'x', permissions: ['camera'] } },
    ];
    for (const manifest of bad) {
      const { fetcher } = server({ [`${BASE}package.json`]: manifest });
      await expect(readPackage(BASE, fetcher)).rejects.toMatchObject({ code: 'plugin.invalidPackage' });
    }
    await expect(readPackage(BASE, server({}).fetcher)).rejects.toMatchObject({ code: 'plugin.download' });
  });

  it('points the imports of the shared modules at their shims, and nothing else', () => {
    const linked = linkShared(`${CODE}import"vue-router";import x from "./vue";`, {
      vue: 'blob:vue',
      '@/plugin-api': 'blob:api',
      'vue-router': 'blob:router',
    });
    expect(linked).toBe(
      'import{ref as e}from"blob:vue";import{AppError}from "blob:api";export default {};import"blob:router";import x from "./vue";',
    );
  });

  it('builds a shim from the names a shared module really exports', () => {
    const source = shimSource('vue', { ref: 1, computed: 2, default: 3, 'not-a-name': 4 });
    expect(source).toContain('globalThis["__tonwerkModules"]["vue"]');
    expect(source).toContain('export const { ref, computed } = m;');
  });
});

describe('installed plugin packages', () => {
  function setup(files: Record<string, unknown>, exported: (code: string) => unknown) {
    const db = new TonwerkDb(`test-packages-${Math.random()}`);
    const host = new PluginHost<object>({ apiVersion: 1, createContext: () => ({}) });
    host.register({ manifest: { id: 'tuner', name: 'Tuner', version: '1.0.0', apiVersion: 1, builtin: true }, activate: () => undefined });
    const codes: string[] = [];
    const packages = createInstalledPackages(db, host, {
      fetcher: server(files).fetcher,
      evaluate: async (code) => {
        codes.push(code);
        return { default: exported(code) };
      },
    });
    return { db, host, packages, codes };
  }
  const hello = (activated: string[]) => ({
    manifest: { id: 'hello', name: 'Hello', version: '0.0.1', apiVersion: 1, permissions: ['midi'], builtin: true },
    activate: () => void activated.push('hello'),
  });

  it('installs a package: keeps its files, links its imports, starts its plugin – never as a plugin of the app', async () => {
    const activated: string[] = [];
    const { db, host, packages, codes } = setup(
      { [`${BASE}package.json`]: PACKAGE, [`${BASE}plugin.js`]: CODE, [`${BASE}icon.svg`]: SVG },
      () => hello(activated),
    );
    expect(await packages.install(BASE)).toEqual({ id: 'hello', version: '1.2.0' });
    expect(activated).toEqual(['hello']);
    const plugin = host.get('hello')!;
    expect(plugin.state).toBe('active');
    expect(plugin.manifest).toMatchObject({ version: '1.2.0', builtin: false });
    expect(plugin.manifest.icon).toMatch(/^data:image\/svg\+xml,/);
    expect(codes[0]).not.toContain('from"vue"');
    expect(await db.pluginPackages.get('hello')).toMatchObject({ url: BASE, code: CODE, version: '1.2.0' });
  });

  it('starts the installed packages again on the next start – from the browser, offline', async () => {
    const activated: string[] = [];
    const first = setup({ [`${BASE}package.json`]: PACKAGE, [`${BASE}plugin.js`]: CODE }, () => hello(activated));
    await first.packages.install(BASE);
    const host = new PluginHost<object>({ apiVersion: 1, createContext: () => ({}) });
    const again = createInstalledPackages(first.db, host, {
      fetcher: server({}).fetcher,
      evaluate: async () => ({ default: hello(activated) }),
    });
    await again.start(() => undefined);
    await host.activateAll();
    expect(host.get('hello')?.state).toBe('active');
  });

  it('keeps the old version running when an update does not load', async () => {
    let broken = false;
    const files = { [`${BASE}package.json`]: PACKAGE, [`${BASE}plugin.js`]: CODE };
    const { db, host, packages } = setup(files, () => (broken ? undefined : hello([])));
    await packages.install(BASE);
    broken = true;
    await expect(packages.install(BASE)).rejects.toMatchObject({ code: 'plugin.invalidPackage' });
    expect(host.get('hello')?.state).toBe('active');
    expect(await db.pluginPackages.get('hello')).toBeDefined();
  });

  it('removes a package: the plugin stops and its files go', async () => {
    const { db, host, packages } = setup({ [`${BASE}package.json`]: PACKAGE, [`${BASE}plugin.js`]: CODE }, () => hello([]));
    await packages.install(BASE);
    await packages.uninstall('hello');
    expect(host.get('hello')).toBeUndefined();
    expect(await db.pluginPackages.get('hello')).toBeUndefined();
    await expect(packages.uninstall('tuner')).rejects.toMatchObject({ code: 'plugin.notInstalled' });
  });

  it('refuses a package that takes the id of a plugin of the app, holds another plugin or asks for more', async () => {
    const tuner = { ...PACKAGE, tonwerk: { id: 'tuner' } };
    await expect(setup({ [`${BASE}package.json`]: tuner }, () => undefined).packages.install(BASE)).rejects.toMatchObject({
      code: 'plugin.taken',
    });
    const files = { [`${BASE}package.json`]: PACKAGE, [`${BASE}plugin.js`]: CODE };
    const other = { manifest: { id: 'other', name: 'Other', version: '1.0.0', apiVersion: 1 }, activate: () => undefined };
    await expect(setup(files, () => other).packages.install(BASE)).rejects.toMatchObject({ code: 'plugin.invalidPackage' });
    const greedy = { manifest: { ...hello([]).manifest, permissions: ['midi', 'audio-input'] }, activate: () => undefined };
    const { db, packages } = setup(files, () => greedy);
    await expect(packages.install(BASE)).rejects.toMatchObject({ code: 'plugin.invalidPackage' });
    expect(await db.pluginPackages.count()).toBe(0);
  });
});
