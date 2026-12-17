import { API_VERSION, AppError, MASTER, type Plugin } from '@/plugin-api';
import { CHARACTERS } from './chain';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** The whole song finished in one step: a character, and an EQ, a compressor and a limiter on the master for it. */
export const masteringPlugin: Plugin = {
  manifest: {
    id: 'mastering',
    name: 'mastering.name',
    description: 'mastering.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/mastering', component: () => import('./MasteringView.vue'), props: { ctx } });
    ctx.commands.register({ id: 'mastering.open', title: 'mastering.open', category: 'project', run: () => ctx.ui.navigate('/mastering') });
    ctx.glossary.registerTerm({ id: 'mastering', title: 'mastering.terms.mastering.title', text: 'mastering.terms.mastering.text' });
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    ctx.commands.register({
      id: 'mastering.set',
      title: 'mastering.commands.set',
      palette: false,
      undoable: true,
      description:
        'Masters the open song: `clear`, `warm` or `loud` puts an EQ, a compressor and a limiter for it on the master, in place of the effects there; `off` takes them away.',
      params: {
        type: 'object',
        properties: { character: { type: 'string', enum: [...CHARACTERS.map((c) => c.id), 'off'] } },
        required: ['character'],
      },
      run: async (p: { character: string }) => {
        const character = CHARACTERS.find((c) => c.id === p?.character);
        if (!character && p?.character !== 'off') {
          throw new AppError('mastering.invalid', 'A character: clear, warm, loud – or off');
        }
        for (const { id } of [...(ctx.project.get().masterInserts ?? [])]) {
          await run('insert.remove', { trackId: MASTER, id });
        }
        for (const { effect, params } of character?.chain ?? []) {
          await run('insert.add', { trackId: MASTER, effect, params });
        }
      },
    });
  },
};
