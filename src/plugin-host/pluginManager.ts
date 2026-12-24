import type { Router } from 'vue-router';
import type { CommandRegistry } from '@/commands/registry';
import type { Project } from '@/project/types';
import { registerSettingsSection } from '@/settings/settingsSections';
import type { useSettings } from '@/settings/settingsStore';
import { errorText } from '@/shared/i18n/i18n';
import type { TonwerkDb } from '@/shared/storage/db';
import { toast } from '@/toast/toasts';
import { API_VERSION, createPluginContext, type PluginContext } from './context';
import PluginsSetting from './PluginsSetting.vue';
import { PluginHost, type Plugin } from './host';
import { createInstalledPackages } from './installedPackages';
import { registerPluginCommands } from './pluginCommands';
import { createPluginStorage } from './pluginStorage';
import { toAppError } from '@/shared/errors';

export interface PluginManagerDeps {
  plugins: Plugin<PluginContext>[];
  commands: CommandRegistry;
  router: Router;
  db: TonwerkDb;
  settings: ReturnType<typeof useSettings>;
  getProject(): Project;
}

/**
 * Creates the plugin host, registers the plugins – the app's and the packages installed from outside – and their
 * commands, keeps the list of switched-off plugins in the settings and activates everything. Plugins add routes, so
 * call it before the router resolves.
 */
export async function startPlugins({ plugins: list, commands, router, db, settings, getProject }: PluginManagerDeps) {
  const plugins = new PluginHost<PluginContext>({
    apiVersion: API_VERSION,
    createContext: (manifest, track) =>
      createPluginContext({ commands, router, getProject, storageFor: (id) => createPluginStorage(db, id) }, manifest, track),
    isDisabled: (id) => settings.disabledPlugins.includes(id),
    onError: (id, error) => toast({ kind: 'error', text: 'errors.pluginFailed', params: { id, detail: errorText(error) } }),
  });
  for (const plugin of list) {
    try {
      plugins.register(plugin);
    } catch (error) {
      console.error('[tonwerk] plugin rejected', error);
    }
  }
  const packages = createInstalledPackages(db, plugins);
  await packages.start((id, error) =>
    toast({ kind: 'error', text: 'errors.pluginFailed', params: { id, detail: errorText(toAppError(error, 'plugin.loadFailed')) } }),
  );
  plugins.changed.on(() => {
    settings.disabledPlugins = plugins
      .list()
      .filter((p) => p.state === 'disabled')
      .map((p) => p.manifest.id);
  });
  registerPluginCommands(commands, router, plugins, packages);
  registerSettingsSection({ id: 'plugins', order: 90, component: PluginsSetting });
  await plugins.activateAll();
  return plugins;
}
