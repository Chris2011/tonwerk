import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { fileNameOf, findSongs, freeSongs } from './songs';

/** How long a score may take to arrive (ms). */
const PATIENCE = 20_000;
/** As many songs as `openscore.find` gives back. */
const MOST = 50;

/** Free art songs of the OpenScore Lieder corpus (CC0), one tap away from the song library. */
export const openScorePlugin: Plugin = {
  manifest: {
    id: 'source-openscore',
    name: 'openscore.name',
    description: 'openscore.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    permissions: ['network'],
    dependsOn: ['library', 'format-musicxml'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const library = ctx.services.get('library');
    library.registerSource({ id: 'openscore', title: 'openscore.source', to: '/source-openscore' });
    ctx.ui.registerRoute({ path: '/source-openscore', component: () => import('./FreeSongsView.vue'), props: { ctx } });
    ctx.help.registerFaq({ id: 'openscore.free', question: 'openscore.faq.question', answer: 'openscore.faq.answer' });

    ctx.commands.register({
      id: 'openscore.open',
      title: 'openscore.title',
      category: 'app',
      run: () => ctx.ui.navigate('/source-openscore'),
    });
    ctx.commands.register({
      id: 'openscore.find',
      title: 'openscore.find',
      palette: false,
      readOnly: true,
      description: `Free art songs (OpenScore Lieder, CC0) by words of title, composer, collection or poet; at most ${MOST}.`,
      params: {
        type: 'object',
        properties: { query: { type: 'string' }, language: { type: 'string', description: 'Language of the words, e.g. DE, EN, FR' } },
        required: ['query'],
      },
      run: async ({ query, language }: { query: string; language?: string }) =>
        findSongs(await freeSongs(), String(query), language)
          .slice(0, MOST)
          .map(({ id, title, composer, set, poet, languages }) => ({ id, title, composer, set, poet, languages })),
    });
    ctx.commands.register({
      id: 'openscore.add',
      title: 'openscore.add',
      palette: false,
      description: 'Downloads a free song (`id` of openscore.find) from GitHub into the song library; its id there.',
      params: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] },
      run: async ({ id }: { id: number }): Promise<string> => {
        const song = (await freeSongs()).find((s) => s.id === id);
        if (!song) {
          throw new AppError('openscore.unknown', `No free song ${id}`, { id });
        }
        const name = fileNameOf(song);
        const there = library.songs().find((s) => s.fileName === name);
        if (there) {
          return there.id;
        }
        const data = await fetch(song.url, { signal: AbortSignal.timeout(PATIENCE) })
          .then((response) => (response.ok ? response.blob() : undefined))
          .catch(() => undefined);
        if (!data) {
          throw new AppError('openscore.notLoaded', `Could not download "${song.title}"`, { title: song.title });
        }
        const added = await ctx.commands.execute<string>('library.add', { file: new File([data], name) });
        if (!added.ok) {
          throw added.error;
        }
        return added.value;
      },
    });
  },
};
