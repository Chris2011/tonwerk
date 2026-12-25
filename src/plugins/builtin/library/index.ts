import { API_VERSION, AppError, toBase64, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { receiveLaunchedFiles } from './addSongs';
import { lastPlayed, createSongLibrary, type LibraryService } from './songLibrary';

export type { LibraryService, Song, SongOpener, SongSource, TrackKind } from './songLibrary';

/**
 * The song library: song files (Guitar Pro, MusicXML, MIDI …) kept in the browser, opened with the file picker or
 * by dropping them on the page; a list with search; players open songs from here through `registerOpener`.
 */
export const libraryPlugin: Plugin = {
  manifest: {
    id: 'library',
    name: 'library.name',
    description: 'library.description',
    icon,
    version: '1.4.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  async activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'tag', title: 'library.terms.tag.title', text: 'library.terms.tag.text' });
    ctx.help.registerGuide({
      id: 'library.addSong',
      title: 'library.guides.addSong.title',
      steps: [
        {
          route: '/library',
          target: '[data-tour="library-add"]',
          title: 'library.guides.addSong.add.title',
          text: 'library.guides.addSong.add.text',
        },
        {
          route: '/library',
          target: '[data-tour="library-list"]',
          title: 'library.guides.addSong.play.title',
          text: 'library.guides.addSong.play.text',
        },
        { title: 'library.guides.addSong.player.title', text: 'library.guides.addSong.player.text' },
      ],
    });
    for (const id of ['formats', 'where']) {
      ctx.help.registerFaq({ id: `library.${id}`, question: `library.faq.${id}.question`, answer: `library.faq.${id}.answer` });
    }
    const library = createSongLibrary(ctx.storage, ctx.services.get('formats'));
    await library.load();
    // songs added before the lyrics were kept get them now, once, in the background
    void library.readMissingTexts();

    const service: LibraryService = {
      songs: () => library.songs,
      file: library.file,
      registerOpener: library.registerOpener,
      openers: () => library.openers,
      registerSource: library.registerSource,
    };
    ctx.services.provide('library', service, {
      // A plugin's openers and sources are withdrawn with the plugin.
      forPlugin: (_plugin, track) => ({
        ...service,
        registerOpener: (opener) => track(library.registerOpener(opener)),
        registerSource: (source) => track(library.registerSource(source)),
      }),
    });

    ctx.commands.register({ id: 'library.open', title: 'library.open', category: 'app', run: () => ctx.ui.navigate('/library') });
    ctx.commands.register({
      id: 'library.list',
      title: 'library.list',
      palette: false,
      description: 'The songs in the library: title, artist, instruments, file name, when added and opened, star and tags.',
      readOnly: true,
      // without the lyrics kept for the search: they would make the answer long
      run: () => library.songs.map(({ text: _text, ...song }) => song),
    });
    const songId = { type: 'string', description: 'Song id' } as const;
    ctx.commands.register<{ id: string; favourite: boolean }, void>({
      id: 'library.setFavourite',
      title: 'library.setFavourite',
      palette: false,
      description: 'Marks a song with a star, or takes the star away.',
      params: { type: 'object', properties: { id: songId, favourite: { type: 'boolean' } }, required: ['id', 'favourite'] },
      run: ({ id, favourite }) => library.update(id, { favourite }),
    });
    ctx.commands.register<{ id: string; tags: string[] }, void>({
      id: 'library.setTags',
      title: 'library.setTags',
      palette: false,
      description: 'Sets the tags of a song (own words such as "gig" or "to learn"; at most twelve).',
      params: {
        type: 'object',
        properties: { id: songId, tags: { type: 'array', items: { type: 'string' } } },
        required: ['id', 'tags'],
      },
      run: ({ id, tags }) => library.update(id, { tags }),
    });
    ctx.commands.register<{ file: File; title?: string; artist?: string }, string>({
      id: 'library.add',
      title: 'library.add',
      palette: false,
      // a File: not over JSON – the remote API gets an upload of its own later
      remote: false,
      run: async ({ file, title, artist }) => (await library.add(file, { title, artist })).id,
    });
    ctx.commands.register<{ id: string }, { name: string; type: string; base64: string }>({
      id: 'library.file',
      title: 'library.file',
      palette: false,
      readOnly: true,
      description: 'The stored file of a song (as added: Guitar Pro, MusicXML, MIDI …), Base64-encoded with its name and type.',
      params: { type: 'object', properties: { id: { type: 'string', description: 'Song id' } }, required: ['id'] },
      run: async ({ id }) => {
        const file = await library.file(id);
        if (!file) {
          throw new AppError('library.missing', 'The song is not in the library', { id });
        }
        return { name: file.name, type: file.type, base64: toBase64(file.data) };
      },
    });
    ctx.commands.register<{ id: string; format: string }, { name: string; type: string; base64: string }>({
      id: 'library.saveAs',
      title: 'library.saveAs',
      palette: false,
      readOnly: true,
      description:
        'A song of the library written in another format (a format id from the writers, e.g. guitar-pro, midi, alphatex), Base64-encoded with its name and type.',
      params: {
        type: 'object',
        properties: { id: { type: 'string', description: 'Song id' }, format: { type: 'string', description: 'Format id' } },
        required: ['id', 'format'],
      },
      run: async ({ id, format }) => {
        const file = await library.saveAs(id, format);
        return { name: file.name, type: file.type, base64: toBase64(await file.arrayBuffer()) };
      },
    });
    ctx.commands.register<{ id: string }, void>({
      id: 'library.openInStudio',
      title: 'library.openInStudio',
      palette: false,
      description: 'Opens a song in the studio as tracks to edit – a copy, the same one the next time; the song in the library stays.',
      params: { type: 'object', properties: { id: songId }, required: ['id'] },
      run: async ({ id }) => {
        const result = await ctx.commands.execute('studio.openScore', { key: id, project: await library.read(id) });
        if (!result.ok) {
          throw result.error;
        }
      },
    });
    ctx.commands.register<{ id: string }, void>({
      id: 'library.remove',
      title: 'library.remove',
      palette: false,
      description: 'Deletes a song and its file from the library.',
      params: { type: 'object', properties: { id: { type: 'string', description: 'Song id' } }, required: ['id'] },
      run: ({ id }) => library.remove(id),
    });
    ctx.commands.register<{ id: string; opener: string }, void>({
      id: 'library.openSong',
      title: 'library.openSong',
      palette: false,
      description: 'Opens a song with one of the players (openers), e.g. the tab player.',
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Song id' },
          opener: { type: 'string', description: 'Opener id, e.g. tab-player' },
        },
        required: ['id', 'opener'],
      },
      run: async ({ id, opener }) => {
        const song = library.songs.find((s) => s.id === id);
        const target = library.openers.find((o) => o.id === opener);
        if (song && target) {
          await library.markOpened(id);
          await target.open(song);
        }
      },
    });

    receiveLaunchedFiles(ctx, library);
    ctx.ui.registerRoute({ path: '/library', component: () => import('./LibraryView.vue'), props: { ctx, library } });
    ctx.ui.registerHomeStart({
      id: 'last',
      offer: () => {
        const last = lastPlayed(library.songs, library.openers);
        return (
          last && {
            icon: '🎵',
            title: last.song.title,
            text: last.song.artist,
            action: last.opener.title,
            since: last.song.openedAt,
            open: () => ctx.commands.execute('library.openSong', { id: last.song.id, opener: last.opener.id }),
          }
        );
      },
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎵',
      color: '#30a46c',
      order: 25,
      main: true,
      title: 'library.tile.title',
      description: 'library.tile.text',
      to: '/library',
    });
  },
};
