import type { Router } from 'vue-router';
import type { CommandRegistry } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { PluginContext } from './context';
import type { PluginHost } from './host';

/** Opens the plugins page and switches plugins on and off. */
export function registerPluginCommands(commands: CommandRegistry, router: Router, plugins: PluginHost<PluginContext>): void {
  commands.register({ id: 'app.plugins', title: 'commands.openPlugins', category: 'app', run: () => router.push('/plugins') });
  commands.register({
    id: 'plugins.setEnabled',
    title: 'commands.pluginsSetEnabled',
    palette: false,
    run: async (p: { id: string; enabled: boolean }) => {
      if (!plugins.get(p?.id)) {
        throw new AppError('plugin.notFound', 'Plugin not found', { id: String(p?.id) });
      }
      await plugins.setEnabled(p.id, !!p.enabled);
    },
  });
}
