import { API_VERSION, AppError, PPQ, timelineOf, type ClipTab, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { INSTRUMENTS, instrumentOf, ON_STAFF, type Instrument } from './instruments';
import { makeTab } from './makeTab';
import { changeOf, readText, writeText } from './songText';

/** Tabs and notes written by hand. Both are a clip of notes, so the studio plays and mixes them. */
export const notationEditorPlugin: Plugin = {
  manifest: {
    id: 'notation-editor',
    name: 'notation-editor.name',
    description: 'notation-editor.description',
    icon,
    version: '1.12.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'notenwerk',
    dependsOn: ['alphatab'],
    permissions: ['midi'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/notation-editor', component: () => import('./TabStartView.vue'), props: { ctx } });
    ctx.ui.registerRoute({ path: '/notation-editor/:clipId', component: () => import('./ClipView.vue'), props: { ctx } });
    ctx.ui.registerRoute({
      path: '/notation-editor/:clipId/text',
      component: () => import('./ClipView.vue'),
      props: { ctx, asText: true },
    });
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
      description: 'Opens a clip of notes to edit it: a tab as a tab, other notes on a staff.',
      params: { type: 'object', properties: { clipId: { type: 'string' } }, required: ['clipId'] },
      run: (p: { clipId: string }) => ctx.ui.navigate(`/notation-editor/${encodeURIComponent(String(p?.clipId))}`),
    });
    ctx.commands.register({
      id: 'notation-editor.setText',
      title: 'notation-editor.text.write',
      palette: false,
      undoable: true,
      merge: (p: { clipId: string }) => `notation-editor.setText:${p?.clipId}`,
      description:
        'Writes a clip of notes from a text: `format` is `tonscript`, `abc`, `alphatex` or `lilypond` (a tab not as `abc`). Takes the first part of the text, with its title, tempo, meter and key; notes the text does not change keep their timing.',
      params: {
        type: 'object',
        properties: { clipId: { type: 'string' }, format: { type: 'string' }, text: { type: 'string' } },
        required: ['clipId', 'format', 'text'],
      },
      run: async (p: { clipId: string; format: string; text: string }) => {
        const project = ctx.project.get();
        const format = ctx.services
          .get('formats')
          .list()
          .find((f) => f.id === p?.format && f.text);
        const text = String(p?.text);
        const problem = format && (await format.text!.check(text)).find((one) => one.error);
        if (!format || problem) {
          throw new AppError('notation-editor.unreadable', 'The text cannot be read', { line: problem?.line ?? 1 });
        }
        const before = await readText(project, await writeText(project, p.clipId, format), format);
        const { title, maps, tab, notes } = changeOf(project, p.clipId, before, await readText(project, text, format));
        if (title !== undefined) {
          await run('project.rename', { title });
        }
        if (maps) {
          await run('project.setMaps', maps);
        }
        if (tab) {
          await run('noteClip.setTab', { id: p.clipId, tab });
        }
        if (notes) {
          await run('noteClip.setNotes', { id: p.clipId, ...notes });
        }
      },
    });
    ctx.commands.register({
      id: 'notation-editor.add',
      title: 'notation-editor.new',
      palette: false,
      undoable: true,
      description:
        'Puts a track with one empty bar at the start of the open song: a tab for `guitar`, `bass` or `ukulele`, a staff for `piano`, `violin`, `flute` or `drums`. Returns the id of the clip; `noteClip.setTab` or `noteClip.setNotes` writes it.',
      params: {
        type: 'object',
        properties: { instrument: { type: 'string', enum: Object.keys({ ...INSTRUMENTS, ...ON_STAFF }) } },
        required: ['instrument'],
      },
      run: async (p: { instrument: Instrument | keyof typeof ON_STAFF }) => {
        const strings = instrumentOf(p?.instrument);
        const given =
          strings ?? (Object.hasOwn(ON_STAFF, String(p?.instrument)) ? ON_STAFF[p.instrument as keyof typeof ON_STAFF] : undefined);
        if (!given) {
          throw new AppError('notation-editor.unknown', 'Nothing can be begun for this instrument');
        }
        const name = ctx.i18n.t(`notation-editor.instruments.${p.instrument}.name`);
        const trackId = await run<string>('track.addLike', {
          track: { kind: 'instrument', name, instrument: 'sound' in given ? given.sound : { gmProgram: given.gmProgram } },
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
          ...(strings && { tab: { instrument: p.instrument, tuning: strings.tuning, capo: 0, measures: [{ beats: [] }] } }),
        });
      },
    });
    ctx.commands.register({
      id: 'notation-editor.fromNotes',
      title: 'notation-editor.make.title',
      palette: false,
      undoable: true,
      description:
        'Writes a clip of notes as a tab for `guitar`, `bass` or `ukulele`: lengths snap to sixteenths, places are low on the neck. Returns how many notes no string has; they are left out.',
      params: {
        type: 'object',
        properties: { clipId: { type: 'string' }, instrument: { type: 'string', enum: Object.keys(INSTRUMENTS) } },
        required: ['clipId', 'instrument'],
      },
      run: async (p: { clipId: string; instrument: Instrument }) => {
        const given = instrumentOf(p?.instrument);
        if (!given) {
          throw new AppError('notation-editor.unknown', 'A tab is for a guitar, a bass or a ukulele');
        }
        const project = ctx.project.get();
        const clip = project.tracks.flatMap((t) => (t.kind === 'instrument' ? t.clips : [])).find((c) => c.id === p.clipId);
        if (!clip) {
          throw new AppError('clip.notFound', 'Clip not found', { id: String(p.clipId) });
        }
        const timeline = timelineOf(project);
        const first = timeline.bar(clip.startTick);
        if (timeline.barStart(first) !== clip.startTick) {
          throw new AppError('notation-editor.notOnBar', 'The clip has to begin with a bar');
        }
        const last = timeline.bar(clip.startTick + clip.lengthTicks - 1);
        const bars = Array.from({ length: last - first + 1 }, (_, i) => timeline.barStart(first + i + 1) - timeline.barStart(first + i));
        const strings: Omit<ClipTab, 'measures'> = { instrument: p.instrument, tuning: [...given.tuning], capo: 0 };
        // what lies past the end of a clip is not heard
        const heard = clip.notes.filter((n) => n.tick < clip.lengthTicks);
        const { tab, left } = makeTab(heard, strings, bars);
        if (heard.length && left === heard.length) {
          throw new AppError('notation-editor.outOfReach', 'No string has any of these notes');
        }
        await run('noteClip.setTab', { id: clip.id, tab });
        return left;
      },
    });
  },
};
