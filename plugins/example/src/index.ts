import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';

/**
 * Reference plugin for plugin authors – a plugin package of its own (`plugins/example/`, built with
 * `npm run plugins:build`), which the app's development builds also load as a built-in plugin. Shows the basics –
 * translations, a command, a page, plugin storage – and how content reaches another plugin through its service (a
 * small learning path). Copy this folder to start a new plugin package.
 */
export const examplePlugin: Plugin = {
  manifest: {
    id: 'example',
    name: 'example.name',
    description: 'example.description',
    icon,
    version: '1.0.1',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['learn-path'],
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
    // Content is data: a path with one unit of two `choice` exercises (texts are this plugin's i18n keys).
    ctx.services.get('learnPath').registerPath({
      id: 'example.notes',
      title: 'example.path.title',
      subtitle: 'example.path.subtitle',
      icon: '🧪',
      units: [
        {
          id: 'note-names',
          title: 'example.path.unit',
          exercises: [
            { type: 'choice', question: 'example.path.afterC', options: ['C', 'D', 'E'], answer: 'D' },
            { type: 'choice', question: 'example.path.beforeG', options: ['E', 'F', 'A'], answer: 'F' },
          ],
        },
        {
          id: 'every-type',
          title: 'example.path.everyType',
          exercises: [
            { type: 'recognise-note', note: 'E4' },
            { type: 'play-note', note: 'G4' },
            {
              type: 'listen',
              play: [['C4'], ['G4']],
              question: 'example.path.higher',
              options: ['example.path.first', 'example.path.second'],
              answer: 'example.path.second',
              item: 'higher-lower',
            },
            { type: 'rhythm', beats: [0, 1, 2, 3], bpm: 90 },
          ],
        },
      ],
    });
    ctx.commands.register({ id: 'example.open', title: 'example.open', category: 'app', run: () => ctx.ui.navigate('/example') });
  },
};

/** A package's plugin is its default export. */
export default examplePlugin;
