import { API_VERSION, AppError, type Plugin, type Project } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { fromScore } from './fromScore';
import { importAudio, trackName } from './importAudio';
import { createStudio, FIRST_INSTRUMENT, type Studio } from './studio';

let studio: Studio | undefined;

/** The studio, simple mode: songs of one's own, recorded track by track with a red button. */
export const studioPlugin: Plugin = {
  manifest: {
    id: 'studio',
    name: 'studio.name',
    description: 'studio.description',
    icon,
    version: '1.7.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
    permissions: ['audio-input', 'midi'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const own = createStudio(ctx);
    studio = own;
    ctx.ui.registerRoute({ path: '/studio', component: () => import('./SongsView.vue'), props: { ctx, studio: own } });
    ctx.ui.registerRoute({ path: '/studio/song', component: () => import('./SongView.vue'), props: { studio: own } });
    ctx.commands.register({ id: 'studio.open', title: 'studio.open', category: 'app', run: () => ctx.ui.navigate('/studio') });
    ctx.commands.register({
      id: 'studio.openScore',
      title: 'studio.openScore',
      palette: false,
      remote: false,
      // the song made of a score is found again by the score's `key`, with what was changed in it
      run: async ({ key, project }: { key: string; project: Project }) => {
        const made = await ctx.storage.get<Record<string, string>>('fromScores', {});
        const songs = await own.execute<{ id: string }[]>('project.list');
        let id = songs.find((s) => s.id === made[key])?.id;
        if (!id) {
          id = await own.execute<string>('project.import', { project: fromScore(project) });
          await ctx.storage.set('fromScores', { ...made, [key]: id });
        }
        await own.execute('project.open', { id });
        await ctx.ui.navigate('/studio/song');
      },
    });
    ctx.commands.register({
      id: 'studio.record',
      title: 'studio.record',
      palette: false,
      description: 'Records the microphone into a new track of the open project, until `song.stop`.',
      run: () => own.record(),
    });
    ctx.commands.register({
      id: 'studio.addRecording',
      title: 'studio.addRecording',
      palette: false,
      undoable: true,
      remote: false,
      run: async ({
        name,
        ...clip
      }: {
        name: string;
        sourceId: string;
        startTick: number;
        offsetSamples: number;
        lengthSamples: number;
      }) => {
        const trackId = await own.execute<string>('track.add', { kind: 'audio', name });
        return own.execute<string>('clip.add', { trackId, ...clip });
      },
    });
    ctx.commands.register({
      id: 'studio.addFile',
      title: 'studio.addRecording',
      palette: false,
      remote: false,
      // an audio file at the start of the open song; returns the id of its clip
      run: async ({ file }: { file: File }) => {
        const { id, frames } = await importAudio(file, ctx.services.get('audio'), ctx.project.get().sampleRate);
        return own.execute<string>('studio.addRecording', {
          sourceId: id,
          startTick: 0,
          offsetSamples: 0,
          lengthSamples: frames,
          name: trackName(file),
        });
      },
    });
    ctx.commands.register({
      id: 'studio.addInstrumentTrack',
      title: 'studio.addInstrumentTrack',
      palette: false,
      undoable: true,
      description: 'Adds an instrument track playing the first instrument; returns its id.',
      params: { type: 'object', properties: { name: { type: 'string' } } },
      run: async ({ name }: { name?: string }) => {
        const trackId = await own.execute<string>('track.add', { kind: 'instrument', name: name ?? 'Instrument' });
        await own.execute('track.set', { id: trackId, instrumentId: FIRST_INSTRUMENT });
        return trackId;
      },
    });
    ctx.commands.register({
      id: 'studio.changeChords',
      title: 'studio.song.chords',
      palette: false,
      undoable: true,
      remote: false,
      run: async ({ change, params }: { change: string; params: unknown }) => {
        await own.execute(change, params);
        // loops, the band and the tune for words go along with them
        for (const follow of ['loops.follow', 'session-players.follow', 'songwriting.follow'].filter(own.has)) {
          await own.execute(follow);
        }
      },
    });
    ctx.commands.register({
      id: 'studio.arm',
      title: 'studio.arm',
      palette: false,
      description: 'Arms an audio or instrument track: the red button records into it, the keys play it.',
      params: { type: 'object', properties: { trackId: { type: 'string' } }, required: ['trackId'] },
      run: (p: { trackId: string }) => {
        const kind = ctx.project.get().tracks.find((t) => t.id === p?.trackId)?.kind;
        if (kind !== 'audio' && kind !== 'instrument') {
          throw new AppError('track.notFound', 'No audio or instrument track with this id', { id: String(p?.trackId) });
        }
        own.armed.value = p.trackId;
      },
    });
    ctx.ui.registerHomeStart({
      id: 'last',
      offer: async () => {
        const [song] = await own.execute<{ id: string; title: string; updatedAt: string }[]>('project.list');
        return (
          song && {
            icon: '🎛️',
            title: song.title,
            text: 'studio.last.text',
            action: 'studio.last.open',
            since: song.updatedAt,
            open: async () => {
              try {
                await own.execute('project.open', { id: song.id });
                await ctx.ui.navigate('/studio/song');
              } catch (error) {
                own.tell(error);
              }
            },
          }
        );
      },
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎛️',
      color: '#8e4ec6',
      order: 60,
      main: true,
      title: 'studio.tile.title',
      description: 'studio.tile.text',
      to: '/studio',
    });
  },
  deactivate() {
    studio?.disposable.dispose();
    studio = undefined;
  },
};
