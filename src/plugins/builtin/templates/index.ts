import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import { execute, fill } from './fill';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createOwn } from './own';
import { SONGS } from './songs';

const ID = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } as const;

/** Songs to begin with: tracks that sound right, a beat and the parts of the song – and templates of one's own. */
export const templatesPlugin: Plugin = {
  manifest: {
    id: 'templates',
    name: 'templates.name',
    description: 'templates.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const own = createOwn(ctx);
    ctx.ui.registerRoute({ path: '/templates', component: () => import('./TemplatesView.vue'), props: { ctx } });
    ctx.commands.register({ id: 'templates.open', title: 'templates.open', category: 'project', run: () => ctx.ui.navigate('/templates') });
    ctx.commands.register({
      id: 'templates.list',
      title: 'templates.commands.list',
      palette: false,
      readOnly: true,
      description: 'The templates: those of the app (`builtin`) and your own, each with id, name and kind (`song` or `track`).',
      run: async () => [
        ...SONGS.map(({ id }) => ({ id, name: ctx.i18n.t(`templates.songs.${id}.name`), kind: 'song', builtin: true })),
        ...(await own.list()),
      ],
    });
    ctx.commands.register({
      id: 'templates.begin',
      title: 'templates.commands.begin',
      palette: false,
      description: `Begins a new song from a template – ${SONGS.map((s) => `\`${s.id}\``).join(', ')} or the id of your own – and opens it; the open song is saved first.`,
      params: ID,
      run: async (p: { id: string }) => {
        const id = String(p?.id);
        if (SONGS.some((s) => s.id === id)) {
          await execute(ctx, 'project.new', { title: ctx.i18n.t(`templates.songs.${id}.name`) });
          await execute(ctx, 'templates.fill', { id });
        } else {
          const song = await execute<string>(ctx, 'project.import', { project: await own.song(id) });
          await execute(ctx, 'project.open', { id: song });
        }
        // the red button records into the first track there is for it
        const first = ctx.project.get().tracks.find((t) => t.kind === 'audio' && !t.clips.length);
        if (first && ctx.commands.list().some((c) => c.id === 'studio.arm')) {
          await execute(ctx, 'studio.arm', { trackId: first.id });
        }
      },
    });
    // a command of its own, so that all of it is one undo step in the new song
    ctx.commands.register({
      id: 'templates.fill',
      title: 'templates.commands.fill',
      palette: false,
      undoable: true,
      remote: false,
      run: (p: { id: string }) => {
        const song = SONGS.find((s) => s.id === p?.id);
        if (!song) {
          throw new AppError('templates.notFound', 'Template not found', { id: String(p?.id) });
        }
        return fill(ctx, song);
      },
    });
    ctx.commands.register({
      id: 'templates.keepSong',
      title: 'templates.commands.keepSong',
      palette: false,
      description:
        'Keeps the open song as a template: tracks, effects, notes, parts and tempo – its recordings only with `recordings`. Returns its id.',
      params: { type: 'object', properties: { name: { type: 'string' }, recordings: { type: 'boolean' } } },
      run: (p?: { name?: string; recordings?: boolean }) => own.keepSong(p?.name, p?.recordings),
    });
    ctx.commands.register({
      id: 'templates.keepTrack',
      title: 'templates.commands.keepTrack',
      palette: false,
      description: 'Keeps an audio or instrument track of the open song as a template: its sound, effects and levels. Returns its id.',
      params: { type: 'object', properties: { trackId: { type: 'string' } }, required: ['trackId'] },
      run: (p: { trackId: string }) => own.keepTrack(String(p?.trackId)),
    });
    ctx.commands.register({
      id: 'templates.addTrack',
      title: 'templates.commands.addTrack',
      palette: false,
      undoable: true,
      description: 'Adds a track from one of your track templates to the open song; returns the id of the track.',
      params: ID,
      run: (p: { id: string }) => own.addTrack(String(p?.id)),
    });
    ctx.commands.register({
      id: 'templates.rename',
      title: 'templates.commands.rename',
      palette: false,
      description: 'Gives one of your templates another name.',
      params: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } }, required: ['id', 'name'] },
      run: (p: { id: string; name: string }) => own.rename(String(p?.id), String(p?.name ?? '')),
    });
    ctx.commands.register({
      id: 'templates.remove',
      title: 'templates.commands.remove',
      palette: false,
      description: 'Deletes one of your templates for good; songs made from it stay.',
      params: ID,
      run: (p: { id: string }) => own.remove(String(p?.id)),
    });
  },
};
