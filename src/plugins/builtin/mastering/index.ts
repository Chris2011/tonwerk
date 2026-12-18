import { API_VERSION, AppError, MASTER, measureLoudness, type Plugin } from '@/plugin-api';
import { CHARACTERS, LIMITER } from './chain';
import { fitGain } from './fit';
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
        'Masters the open song: `clear`, `warm` or `loud` puts an EQ, a compressor and a limiter for it on the master, in place of the effects there, the limiter at `gain` (dB); `off` takes them away. `mastering.run` finds the gain for a loudness.',
      params: {
        type: 'object',
        properties: {
          character: { type: 'string', enum: [...CHARACTERS.map((c) => c.id), 'off'] },
          gain: { type: 'number', minimum: -12, maximum: 24 },
        },
        required: ['character'],
      },
      run: async (p: { character: string; gain?: number }) => {
        const character = CHARACTERS.find((c) => c.id === p?.character);
        if (!character && p?.character !== 'off') {
          throw new AppError('mastering.invalid', 'A character: clear, warm, loud – or off');
        }
        for (const { id } of [...(ctx.project.get().masterInserts ?? [])]) {
          await run('insert.remove', { trackId: MASTER, id });
        }
        for (const { effect, params } of character?.chain ?? []) {
          await run('insert.add', {
            trackId: MASTER,
            effect,
            params: effect === LIMITER && p.gain !== undefined ? { ...params, gain: p.gain } : params,
          });
        }
      },
    });
    // not undoable itself: the song may be changed while this renders, and that is a step of its own
    ctx.commands.register({
      id: 'mastering.run',
      title: 'mastering.commands.run',
      palette: false,
      description:
        'Masters the open song to a loudness: renders it through the chain of `clear`, `warm` or `loud`, finds the limiter gain for `target` (LUFS; the character has one of its own) and puts the chain on the master. Returns the loudness reached (nothing for a song without sound). Takes a while for a long song.',
      params: {
        type: 'object',
        properties: {
          character: { type: 'string', enum: CHARACTERS.map((c) => c.id) },
          target: { type: 'number', minimum: -36, maximum: -5 },
        },
        required: ['character'],
      },
      run: async (p: { character: string; target?: number }) => {
        const character = CHARACTERS.find((c) => c.id === p?.character);
        if (!character) {
          throw new AppError('mastering.invalid', 'A character: clear, warm or loud');
        }
        const player = ctx.services.get('player');
        const songId = ctx.project.get().id;
        const measure = async (gain: number) => {
          const masterInserts = character.chain.map(({ effect, params }) => ({
            id: effect,
            effect,
            bypass: false,
            params: effect === LIMITER ? { ...params, gain } : params,
          }));
          const buffer = await player.render({ masterInserts }).catch((error: unknown) => {
            if (error instanceof AppError && error.code === 'export.empty') {
              return undefined;
            }
            throw error;
          });
          return buffer
            ? measureLoudness(
                Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c)),
                buffer.sampleRate,
              ).integrated
            : -Infinity;
        };
        const target = typeof p.target === 'number' && p.target >= -36 && p.target <= -5 ? p.target : character.loudness;
        const fitted = await fitGain(measure, target);
        if (ctx.project.get().id !== songId) {
          throw new AppError('mastering.changed', 'Another song was opened meanwhile');
        }
        await run('mastering.set', { character: character.id, gain: fitted?.gain });
        return fitted?.loudness;
      },
    });
  },
};
