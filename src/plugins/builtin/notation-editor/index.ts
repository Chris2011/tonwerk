import { API_VERSION, AppError, PPQ, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** What a tab can be written for: its strings, the lowest first as a tab has them, and its General MIDI sound. */
const INSTRUMENTS = {
  guitar: { tuning: [40, 45, 50, 55, 59, 64], gmProgram: 25 },
  bass: { tuning: [28, 33, 38, 43], gmProgram: 33 },
  ukulele: { tuning: [67, 60, 64, 69], gmProgram: 24 },
} as const;
type Instrument = keyof typeof INSTRUMENTS;

/** Tabs written by hand, on a drawn fretboard or with the keys. A tab is a clip of notes, so the studio plays and mixes it. */
export const notationEditorPlugin: Plugin = {
  manifest: {
    id: 'notation-editor',
    name: 'notation-editor.name',
    description: 'notation-editor.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'notenwerk',
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/notation-editor', component: () => import('./TabStartView.vue'), props: { ctx } });
    ctx.ui.registerRoute({ path: '/notation-editor/:clipId', component: () => import('./TabEditorView.vue'), props: { ctx } });
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    ctx.commands.register({
      id: 'notation-editor.new',
      title: 'notation-editor.new',
      category: 'app',
      run: () => ctx.ui.navigate('/notation-editor'),
    });
    ctx.commands.register({
      id: 'notation-editor.open',
      title: 'notation-editor.open',
      palette: false,
      description: 'Opens a clip that was written as a tab in the tab editor.',
      params: { type: 'object', properties: { clipId: { type: 'string' } }, required: ['clipId'] },
      run: (p: { clipId: string }) => ctx.ui.navigate(`/notation-editor/${encodeURIComponent(String(p?.clipId))}`),
    });
    ctx.commands.register({
      id: 'notation-editor.add',
      title: 'notation-editor.new',
      palette: false,
      undoable: true,
      description:
        'Puts a track with an empty tab of one bar at the start of the open song: `guitar`, `bass` or `ukulele`. Returns the id of the clip; `noteClip.setTab` writes it.',
      params: { type: 'object', properties: { instrument: { type: 'string', enum: Object.keys(INSTRUMENTS) } }, required: ['instrument'] },
      run: async (p: { instrument: Instrument }) => {
        const given = Object.hasOwn(INSTRUMENTS, p?.instrument) ? INSTRUMENTS[p.instrument] : undefined;
        if (!given) {
          throw new AppError('notation-editor.unknown', 'A tab is for a guitar, a bass or a ukulele');
        }
        const name = ctx.i18n.t(`notation-editor.instruments.${p.instrument}.name`);
        const trackId = await run<string>('track.addLike', {
          track: { kind: 'instrument', name, instrument: { gmProgram: given.gmProgram } },
        });
        const { numerator, denominator } = [...ctx.project.get().meterMap].sort((a, b) => a.bar - b.bar)[0] ?? {
          numerator: 4,
          denominator: 4,
        };
        return run<string>('noteClip.add', {
          trackId,
          startTick: 0,
          lengthTicks: (PPQ * 4 * numerator) / denominator,
          notes: [],
          tab: { instrument: p.instrument, tuning: given.tuning, capo: 0, measures: [{ beats: [] }] },
        });
      },
    });
  },
};
