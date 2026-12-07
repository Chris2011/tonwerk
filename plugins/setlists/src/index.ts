import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { createSetlists, type SetlistPlace } from './setlists';

/** Setlists for other plugins: `ctx.services.get('setlists')` (it may be switched off – catch that). */
export interface SetlistsService {
  /** Where the song at `index` of a list stands, with the songs around it; undefined when there is none. */
  place(listId: string, index: number): SetlistPlace | undefined;
  /** The address that plays the song at `index` of a list in stage mode. */
  playAddress(listId: string, index: number): string | undefined;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    setlists: SetlistsService;
  }
}

/**
 * Setlists (for everyone): chord sheets of the library in the order of a gig or a practice session, played through in
 * stage mode – the chord sheet shows where you are and goes on to the next song, also with the foot pedal.
 */
export const setlistsPlugin: Plugin = {
  manifest: {
    id: 'setlists',
    name: 'setlists.name',
    description: 'setlists.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['library'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'setlist', title: 'setlists.terms.setlist.title', text: 'setlists.terms.setlist.text' });
    const setlists = createSetlists(ctx.storage);
    const playAddress = (listId: string, index: number) => {
      const song = setlists.place(listId, index)?.list.songs[index];
      return song && `/chord-sheets/${song}?stage=1&setlist=${encodeURIComponent(listId)}&at=${index}`;
    };
    ctx.services.provide('setlists', { place: setlists.place, playAddress });

    const id = { type: 'string', description: 'Setlist id' } as const;
    ctx.commands.register<{ name: string }, string>({
      id: 'setlists.create',
      title: 'setlists.create',
      palette: false,
      description: 'Creates an empty setlist; returns its id.',
      params: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
      run: ({ name }) => setlists.create(name).id,
    });
    ctx.commands.register<{ id: string; name: string }, void>({
      id: 'setlists.rename',
      title: 'setlists.rename',
      palette: false,
      description: 'Renames a setlist.',
      params: { type: 'object', properties: { id, name: { type: 'string' } }, required: ['id', 'name'] },
      run: ({ id: list, name }) => setlists.rename(list, name),
    });
    ctx.commands.register<{ id: string; songs: string[] }, void>({
      id: 'setlists.setSongs',
      title: 'setlists.setSongs',
      palette: false,
      description: 'Sets the songs of a setlist, in order (song ids of the library).',
      params: { type: 'object', properties: { id, songs: { type: 'array', items: { type: 'string' } } }, required: ['id', 'songs'] },
      run: ({ id: list, songs }) => setlists.setSongs(list, songs),
    });
    ctx.commands.register<{ id: string }, void>({
      id: 'setlists.remove',
      title: 'setlists.remove',
      palette: false,
      description: 'Deletes a setlist (the songs stay in the library).',
      params: { type: 'object', properties: { id }, required: ['id'] },
      run: ({ id: list }) => setlists.remove(list),
    });
    ctx.commands.register<{ id: string; at?: number }, void>({
      id: 'setlists.play',
      title: 'setlists.play',
      palette: false,
      description: 'Plays a setlist in stage mode, from its first song or from `at` (0-based).',
      params: { type: 'object', properties: { id, at: { type: 'integer', minimum: 0 } }, required: ['id'] },
      run: ({ id: list, at = 0 }) => {
        const address = playAddress(list, at);
        if (address) {
          ctx.ui.navigate(address);
        }
      },
    });
    ctx.commands.register({ id: 'setlists.open', title: 'setlists.open', category: 'app', run: () => ctx.ui.navigate('/setlists') });
    ctx.commands.register({
      id: 'setlists.list',
      title: 'setlists.list',
      palette: false,
      readOnly: true,
      description: 'Lists the setlists with their songs (ids).',
      run: () => setlists.lists.value,
    });

    ctx.ui.registerRoute({ path: '/setlists', component: () => import('./SetlistsView.vue'), props: { ctx, setlists } });
    ctx.ui.registerRoute({ path: '/setlists/:id', component: () => import('./SetlistView.vue'), props: { ctx, setlists } });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '📋',
      color: '#12a594',
      order: 41,
      title: 'setlists.name',
      description: 'setlists.tile',
      to: '/setlists',
    });
  },
};

/** A package's plugin is its default export. */
export default setlistsPlugin;
