import { shallowReactive } from 'vue';
import { API_VERSION, AppError, type Disposable, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { findSongs, openScore, openScoreQuartets, type FreeSong, type SongCollection, type SongKind } from './songs';

export type { FreeSong, SongCollection };

/** How long a score may take to arrive (ms). */
const PATIENCE = 20_000;
/** As many songs as `freeSongs.find` gives back. */
const MOST = 50;
const KINDS: SongKind[] = ['song', 'voice', 'choir', 'guitar', 'piano', 'organ', 'strings', 'bowed', 'wind', 'ensemble', 'japanese'];

/** The page “Free songs”: other plugins put their collections on it. */
export interface FreeSongsService {
  readonly collections: readonly SongCollection[];
  register(collection: SongCollection): Disposable;
  /** The songs of all collections. */
  songs(): Promise<FreeSong[]>;
}
declare module '@/plugin-api' {
  interface ServiceMap {
    freeSongs: FreeSongsService;
  }
}

function createFreeSongs(): FreeSongsService {
  const collections = shallowReactive<SongCollection[]>([]);
  const lists = new Map<SongCollection, Promise<FreeSong[]>>();
  const listOf = (collection: SongCollection) => {
    const list = lists.get(collection) ?? collection.songs();
    lists.set(collection, list);
    return list;
  };
  return {
    collections,
    songs: async () => (await Promise.all(collections.map(listOf))).flat(),
    register(collection) {
      collections.push(collection);
      return { dispose: () => void collections.splice(collections.indexOf(collection), 1) };
    },
  };
}

/** Free songs one tap away from the song library: the OpenScore songs and string quartets (CC0), and what other plugins add. */
export const openScorePlugin: Plugin = {
  manifest: {
    id: 'source-openscore',
    name: 'openscore.name',
    description: 'openscore.description',
    icon,
    version: '1.3.0',
    apiVersion: API_VERSION,
    builtin: true,
    permissions: ['network'],
    dependsOn: ['library', 'format-musicxml'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const library = ctx.services.get('library');
    const free = createFreeSongs();
    free.register(openScore);
    free.register(openScoreQuartets);
    ctx.services.provide('freeSongs', free, {
      // a plugin's collection goes with the plugin
      forPlugin: (_plugin, track) => ({ ...free, register: (collection) => track(free.register(collection)) }),
    });
    library.registerSource({ id: 'openscore', title: 'openscore.source', to: '/source-openscore' });
    ctx.ui.registerRoute({ path: '/source-openscore', component: () => import('./FreeSongsView.vue'), props: { ctx } });
    ctx.help.registerFaq({ id: 'openscore.free', question: 'openscore.faq.question', answer: 'openscore.faq.answer' });

    ctx.commands.register({
      id: 'freeSongs.open',
      title: 'openscore.title',
      category: 'app',
      run: () => ctx.ui.navigate('/source-openscore'),
    });
    ctx.commands.register({
      id: 'freeSongs.find',
      title: 'openscore.find',
      palette: false,
      readOnly: true,
      description: `Songs free to play and share, by words of title, composer, collection or poet; at most ${MOST}.`,
      params: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          kind: {
            type: 'string',
            enum: KINDS,
            description: 'What it is for; song: melody with chords, voice: with piano, strings: quartet',
          },
          language: { type: 'string', description: 'Language of the words, e.g. DE, EN, FR' },
        },
        required: ['query'],
      },
      run: async ({ query, kind, language }: { query: string; kind?: string; language?: string }) =>
        findSongs(await free.songs(), String(query), { kind, language })
          .slice(0, MOST)
          .map(({ url: _url, fileName: _fileName, ...song }) => song),
    });
    ctx.commands.register({
      id: 'freeSongs.add',
      title: 'openscore.add',
      palette: false,
      description: 'Downloads a free song (`id` of freeSongs.find) into the song library; its id there.',
      params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      run: async ({ id }: { id: string }): Promise<string> => {
        const song = (await free.songs()).find((s) => s.id === id);
        if (!song) {
          throw new AppError('openscore.unknown', `No free song ${id}`, { id });
        }
        const there = library.songs().find((s) => s.fileName === song.fileName);
        if (there) {
          return there.id;
        }
        const data = await fetch(song.url, { signal: AbortSignal.timeout(PATIENCE) })
          .then((response) => (response.ok ? response.blob() : undefined))
          .catch(() => undefined);
        if (!data) {
          throw new AppError('openscore.notLoaded', `Could not download "${song.title}"`, { title: song.title });
        }
        const added = await ctx.commands.execute<string>('library.add', {
          file: new File([data], song.fileName),
          title: song.title,
          artist: song.composer,
        });
        if (!added.ok) {
          throw added.error;
        }
        return added.value;
      },
    });
  },
};
