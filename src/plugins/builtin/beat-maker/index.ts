import { API_VERSION, AppError, GM_DRUMS, PPQ, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { BEATS, notesOf } from './steps';

/** A beat tapped into a grid of steps. It is a clip of notes on a drum track, so the studio, the mixer and the export know it. */
export const beatMakerPlugin: Plugin = {
  manifest: {
    id: 'beat-maker',
    name: 'beat-maker.name',
    description: 'beat-maker.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/beat-maker', component: () => import('./BeatStartView.vue'), props: { ctx } });
    ctx.ui.registerRoute({ path: '/beat-maker/:clipId', component: () => import('./BeatView.vue'), props: { ctx } });
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    ctx.commands.register({
      id: 'beat-maker.new',
      title: 'beat-maker.new',
      category: 'app',
      run: () => ctx.ui.navigate('/beat-maker'),
    });
    ctx.commands.register({
      id: 'beat-maker.open',
      title: 'beat-maker.open',
      palette: false,
      description: 'Opens a clip of notes on a drum track in the grid of the beat maker.',
      params: { type: 'object', properties: { clipId: { type: 'string' } }, required: ['clipId'] },
      run: (p: { clipId: string }) => ctx.ui.navigate(`/beat-maker/${encodeURIComponent(String(p?.clipId))}`),
    });
    ctx.commands.register({
      id: 'beat-maker.add',
      title: 'beat-maker.add',
      palette: false,
      undoable: true,
      description:
        'Puts a drum track with one bar of a beat – `rock`, `hiphop`, `house` or `empty` – at the start of the open song; a song without tracks takes its tempo too. Returns the id of the clip.',
      params: {
        type: 'object',
        properties: { beat: { type: 'string', enum: BEATS.map((b) => b.id) } },
        required: ['beat'],
      },
      run: async (p: { beat: string }) => {
        const beat = BEATS.find((b) => b.id === p?.beat);
        if (!beat) {
          throw new AppError('beat-maker.unknown', 'A beat: rock, hiphop, house or empty');
        }
        if (!ctx.project.get().tracks.length) {
          await run('project.setTempo', { bpm: beat.bpm });
        }
        const trackId = await run<string>('track.add', { kind: 'instrument', name: 'Beat' });
        await run('track.set', { id: trackId, instrumentId: GM_DRUMS });
        return run<string>('noteClip.add', { trackId, startTick: 0, lengthTicks: PPQ * 4, notes: notesOf(beat) });
      },
    });
    ctx.glossary.registerTerm({ id: 'step-sequencer', title: 'beat-maker.terms.steps.title', text: 'beat-maker.terms.steps.text' });
    ctx.glossary.registerTerm({ id: 'swing', title: 'beat-maker.terms.swing.title', text: 'beat-maker.terms.swing.text' });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🥁',
      color: '#f76b15',
      order: 62,
      title: 'beat-maker.new',
      description: 'beat-maker.tile',
      to: '/beat-maker',
    });
  },
};
