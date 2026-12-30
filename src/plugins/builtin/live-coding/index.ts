import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createLive } from './live';
import { BAR } from './pattern';
import { notesOfBar, PARTS, readProgram, type Line, type Program } from './program';

const MOST_BARS = 64;
const LANGUAGE = `A line for each part, \`<part>: <steps>\`, parts: ${Object.keys(PARTS).join(', ')}; \`tempo: 120\` sets the tempo. The steps share one bar evenly: \`drums: kick hihat snare hihat\`. \`r\` rest, \`_\` holds on, \`[a b]\` two in one step, \`(c e g)\` together, \`"Am"\` a chord, \`|\` next bar, \`<a b>\` another one each time, \`*2\` twice, \`kick(3,8)\` three spread over eight; behind the steps \`.fast 2 .slow 2 .reverse .up 12 .down 12 .volume 60 .every 4 reverse\`.`;
let live: ReturnType<typeof createLive> | undefined;

/** Live coding: short patterns as text that sound while they are written, and become tracks of a song. */
export const liveCodingPlugin: Plugin = {
  manifest: {
    id: 'live-coding',
    name: 'live-coding.name',
    description: 'live-coding.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'codewerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const made = createLive(ctx);
    live = made;
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    function read(text: unknown): Program {
      const program = readProgram(String(text ?? ''));
      const [problem] = program.problems;
      if (problem) {
        const why = ctx.i18n.t(problem.text, problem.params ?? {});
        throw new AppError('live-coding.unreadable', `Line ${problem.line}: ${why}`, { line: problem.line });
      }
      if (!program.lines.length) {
        throw new AppError('live-coding.empty', 'No line plays anything');
      }
      return program;
    }

    ctx.ui.registerRoute({ path: '/live-coding', component: () => import('./LiveView.vue'), props: { ctx, live: made } });
    ctx.commands.register({
      id: 'live-coding.open',
      title: 'live-coding.open',
      category: 'app',
      run: () => ctx.ui.navigate('/live-coding'),
    });
    ctx.commands.register({
      id: 'live-coding.play',
      title: 'live-coding.commands.play',
      palette: false,
      description: `Plays patterns over and over; what plays already changes without a stop. ${LANGUAGE}`,
      params: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
      run: async (p: { text: string }) => {
        const program = read(p?.text);
        if (ctx.services.get('audio').song.playing) {
          await run('song.stop', undefined);
        }
        await made.play(program);
      },
    });
    ctx.commands.register({
      id: 'live-coding.stop',
      title: 'live-coding.commands.stop',
      palette: false,
      description: 'Stops the patterns.',
      run: () => made.stop(),
    });
    ctx.commands.register({
      id: 'live-coding.add',
      title: 'live-coding.commands.add',
      palette: false,
      undoable: true,
      description: `Writes patterns into the open song as notes, a new track for each part; a song without tracks takes their tempo too. Returns the ids of the tracks. ${LANGUAGE}`,
      params: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          bars: { type: 'integer', minimum: 1, maximum: MOST_BARS, description: 'Default: 4' },
          startTick: { type: 'number', minimum: 0 },
        },
        required: ['text'],
      },
      run: async (p: { text: string; bars?: number; startTick?: number }) => {
        const { bpm, lines } = read(p?.text);
        const { bars = 4, startTick = 0 } = p;
        if (!Number.isInteger(bars) || bars < 1 || bars > MOST_BARS) {
          throw new AppError('live-coding.bars', `Between 1 and ${MOST_BARS} bars`, { most: MOST_BARS });
        }
        if (!ctx.project.get().tracks.length) {
          await run('project.setTempo', { bpm });
        }
        const parts = new Map<string, Line[]>();
        lines.forEach((line) => parts.set(line.part, [...(parts.get(line.part) ?? []), line]));
        const ids: string[] = [];
        for (const [part, of] of parts) {
          const notes = Array.from({ length: bars }, (_, bar) =>
            of.flatMap((line) =>
              notesOfBar(line, bar).map((n) => {
                const tick = bar * BAR + n.tick;
                return { ...n, tick, durationTicks: Math.min(n.durationTicks, bars * BAR - tick) };
              }),
            ),
          ).flat();
          const name = ctx.i18n.t(`live-coding.parts.${part}`);
          const trackId = await run<string>('track.addLike', {
            track: { kind: 'instrument', name, instrument: PARTS[part]!.instrument },
          });
          await run('noteClip.add', { trackId, startTick, lengthTicks: bars * BAR, notes });
          ids.push(trackId);
        }
        return ids;
      },
    });
    ctx.glossary.registerTerm({ id: 'live-coding', title: 'live-coding.term.title', text: 'live-coding.term.text' });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '⌨️',
      color: '#12a594',
      order: 64,
      title: 'live-coding.open',
      description: 'live-coding.tile',
      to: '/live-coding',
    });
  },
  deactivate() {
    live?.dispose();
    live = undefined;
  },
};
