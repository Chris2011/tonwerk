import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createStudio, FIRST_INSTRUMENT, type Studio } from './studio';

let studio: Studio | undefined;

/** The studio, simple mode: songs of one's own, recorded track by track with a red button. */
export const studioPlugin: Plugin = {
  manifest: {
    id: 'studio',
    name: 'studio.name',
    description: 'studio.description',
    icon,
    version: '1.0.0',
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
        await own.execute('clip.add', { trackId, ...clip });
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
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎛️',
      color: '#8e4ec6',
      order: 60,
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
