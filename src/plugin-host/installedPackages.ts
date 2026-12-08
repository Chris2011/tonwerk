import { AppError } from '@/shared/errors';
import type { TonwerkDb } from '@/shared/storage/db';
import type { PluginHost } from './host';
import { checkedPlugin, downloadPackage, readPackage, type Fetch, type StoredPackage } from './pluginPackages';
import { linkShared, sharedAddresses } from './sharedModules';

/** Runs a module's code and returns what it exports. */
export type Evaluate = (code: string) => Promise<{ default?: unknown }>;

/** The browser's way: the code as a module of its own address. */
export const importModule: Evaluate = async (code) => {
  const address = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    return (await import(/* @vite-ignore */ address)) as { default?: unknown };
  } finally {
    URL.revokeObjectURL(address);
  }
};

/**
 * The plugin packages installed from outside (ADR-006), kept in the `pluginPackages` table: registered with the host
 * at start, installed (or updated) and removed while the app runs.
 */
export function createInstalledPackages<C>(
  db: TonwerkDb,
  host: PluginHost<C>,
  { evaluate = importModule, fetcher = fetch }: { evaluate?: Evaluate; fetcher?: Fetch } = {},
) {
  /** Runs a package's code and returns its plugin, checked – nothing is registered yet. */
  async function load(stored: StoredPackage) {
    let module;
    try {
      module = await evaluate(linkShared(stored.code, sharedAddresses()));
    } catch (error) {
      throw new AppError('plugin.loadFailed', 'The plugin could not be loaded', { id: stored.id, detail: String(error) });
    }
    return checkedPlugin<C>(stored, module.default);
  }

  /** Registers a package's plugin; its styles go into the page. */
  function register(stored: StoredPackage, plugin: Awaited<ReturnType<typeof load>>): void {
    host.register(plugin);
    if (stored.css) {
      const style = document.createElement('style');
      style.dataset.plugin = stored.id;
      style.textContent = stored.css;
      document.head.append(style);
    }
  }

  async function remove(id: string): Promise<void> {
    await host.unregister(id);
    document.head.querySelectorAll(`style[data-plugin="${CSS.escape(id)}"]`).forEach((style) => style.remove());
  }

  return {
    /** Registers every installed package; one that fails to load is reported and left out, the others go on. */
    async start(onError: (id: string, error: unknown) => void): Promise<void> {
      for (const stored of (await db.pluginPackages.toArray()) as StoredPackage[]) {
        await load(stored)
          .then((plugin) => register(stored, plugin))
          .catch((error: unknown) => onError(stored.id, error));
      }
    },
    /** Installs the package at `address`, or updates the one installed with its id; then starts it. */
    async install(address: string): Promise<{ id: string; version: string }> {
      const preview = await readPackage(address, fetcher);
      if (host.get(preview.id)?.manifest.builtin) {
        throw new AppError('plugin.taken', 'A plugin of the app has this id', { id: preview.id });
      }
      const stored = await downloadPackage(preview, fetcher);
      // an update replaces the old version only once the new one has loaded
      const plugin = await load(stored);
      await remove(preview.id);
      register(stored, plugin);
      await db.pluginPackages.put(stored);
      await host.activate(preview.id);
      return { id: stored.id, version: stored.version };
    },
    async uninstall(id: string): Promise<void> {
      if (!(await db.pluginPackages.get(id))) {
        throw new AppError('plugin.notInstalled', 'The plugin was not installed from a package', { id });
      }
      // gone from the browser first: the page shows it removed only once a reload cannot bring it back
      await db.pluginPackages.delete(id);
      await remove(id);
    },
  };
}
