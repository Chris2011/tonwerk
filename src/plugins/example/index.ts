import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';

/**
 * Reference plugin for plugin authors (loaded in dev builds only). Shows the four basics:
 * translations, a command, a page and plugin storage. Copy this folder to start a new plugin.
 */
export const examplePlugin: Plugin = {
  manifest: {
    id: 'example',
    name: 'example.name',
    description: 'example.description',
    version: '0.1.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);

    ctx.commands.register({
      id: 'example.greet',
      title: 'example.greet',
      category: 'app',
      run: async () => {
        const count = (await ctx.storage.get('greetings', 0)) + 1;
        await ctx.storage.set('greetings', count);
        ctx.ui.toast({ kind: 'success', text: 'example.hello', params: { count } });
        return count;
      },
    });

    ctx.ui.registerRoute({ path: '/example', component: () => import('./ExampleView.vue'), props: { ctx } });
    ctx.commands.register({ id: 'example.open', title: 'example.open', category: 'app', run: () => ctx.ui.navigate('/example') });
  },
};
