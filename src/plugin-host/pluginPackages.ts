import { AppError } from '@/shared/errors';
import type { Plugin, PluginPermission } from './host';

/**
 * Plugin packages from outside (ADR-006): a folder at an address with
 *
 *   package.json   name, version and `tonwerk: { id, main, permissions }` – read before anything runs
 *   <main>         the plugin as one ES module (default export: the plugin), its shared imports kept (`vue` …)
 *   style.css      its styles, if any
 *   icon.svg       its icon, if any
 *
 * Installing keeps all of it in the browser, so it starts offline too.
 */
export interface PackagePreview {
  /** The folder's address, ending in `/`. */
  url: string;
  id: string;
  name: string;
  version: string;
  main: string;
  permissions: PluginPermission[];
}

export interface StoredPackage extends Omit<PackagePreview, 'main'> {
  code: string;
  css?: string;
  /** The icon as a data address. */
  icon?: string;
  installedAt: string;
}

export type Fetch = (input: string) => Promise<Pick<Response, 'ok' | 'status' | 'text' | 'json'>>;

const ID = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*$/;
const VERSION = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
const PERMISSIONS: readonly PluginPermission[] = ['audio-input', 'midi', 'network', 'storage', 'clipboard'];
/** A main file in the folder itself or below it: no `..`, no other address. */
const MAIN = /^(?!.*\.\.)[\w./-]+\.m?js$/;

/** The folder's address, normalised (`…/my-plugin/`), or an error for anything but http(s). */
export function folderUrl(address: string): string {
  let url: URL;
  try {
    url = new URL(address.trim());
  } catch {
    throw new AppError('plugin.invalidAddress', 'Not a web address', { address });
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new AppError('plugin.invalidAddress', 'Not a web address', { address });
  }
  url.hash = '';
  url.search = '';
  url.pathname = url.pathname.replace(/\/package\.json$/, '/').replace(/\/?$/, '/');
  return url.href;
}

async function download(fetcher: Fetch, url: string): Promise<Awaited<ReturnType<Fetch>>> {
  let response;
  try {
    response = await fetcher(url);
  } catch (error) {
    throw new AppError('plugin.download', 'Download failed', { address: url, detail: String(error) });
  }
  if (!response.ok) {
    throw new AppError('plugin.download', 'Download failed', { address: url, detail: `HTTP ${response.status}` });
  }
  return response;
}

/** Reads and checks a package's package.json – nothing of the plugin runs. */
export async function readPackage(address: string, fetcher: Fetch = fetch): Promise<PackagePreview> {
  const url = folderUrl(address);
  const manifest = (await (await download(fetcher, `${url}package.json`)).json().catch(() => null)) as {
    name?: unknown;
    version?: unknown;
    tonwerk?: { id?: unknown; main?: unknown; permissions?: unknown };
  } | null;
  const tonwerk = manifest?.tonwerk;
  const id = String(tonwerk?.id ?? '');
  const version = String(manifest?.version ?? '');
  const main = String(tonwerk?.main ?? 'plugin.js').replace(/^\.\//, '');
  const permissions = Array.isArray(tonwerk?.permissions) ? tonwerk.permissions.map(String) : [];
  if (!tonwerk || !ID.test(id) || !VERSION.test(version) || !MAIN.test(main)) {
    throw new AppError('plugin.invalidPackage', 'Not a Tonwerk plugin package', { address: url });
  }
  if (permissions.some((p) => !PERMISSIONS.includes(p as PluginPermission))) {
    throw new AppError('plugin.invalidPackage', 'Unknown permission', { address: url });
  }
  return { url, id, name: String(manifest?.name ?? id), version, main, permissions: permissions as PluginPermission[] };
}

/** Downloads the package's files: the plugin, and its styles and icon if it has them. */
export async function downloadPackage(preview: PackagePreview, fetcher: Fetch = fetch): Promise<StoredPackage> {
  const { main, ...rest } = preview;
  const optional = async (file: string) => {
    const response = await fetcher(`${preview.url}${file}`).catch(() => undefined);
    return response?.ok ? response.text() : undefined;
  };
  const [code, css, svg] = await Promise.all([
    download(fetcher, `${preview.url}${main}`).then((r) => r.text()),
    optional('style.css'),
    optional('icon.svg'),
  ]);
  return {
    ...rest,
    code,
    ...(css ? { css } : {}),
    ...(svg?.includes('<svg') ? { icon: `data:image/svg+xml,${encodeURIComponent(svg)}` } : {}),
    installedAt: new Date().toISOString(),
  };
}

/**
 * The plugin a stored package holds, checked against its package.json: the same id and version, never built-in, its
 * icon from the package, and only the permissions the user was shown.
 */
export function checkedPlugin<C>(stored: StoredPackage, plugin: unknown): Plugin<C> {
  const candidate = plugin as Plugin<C> | undefined;
  const manifest = candidate?.manifest;
  if (!manifest || typeof candidate.activate !== 'function' || manifest.id !== stored.id) {
    throw new AppError('plugin.invalidPackage', 'The package holds no plugin of its id', { address: stored.url });
  }
  const extra = (manifest.permissions ?? []).filter((p) => !stored.permissions.includes(p));
  if (extra.length) {
    throw new AppError('plugin.invalidPackage', 'The plugin asks for more than its package says', { address: stored.url });
  }
  return { ...candidate, manifest: { ...manifest, version: stored.version, builtin: false, icon: stored.icon } };
}
