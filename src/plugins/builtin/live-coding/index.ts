import { API_VERSION, AppError, songEnd, timelineOf, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createLive } from './live';
import { notesOfBar, PARTS, readProgram, type Line, type Program } from './program';

const MOST_BARS = 400;
/** So many bars where no song says how long. */
const BARS = 4;
/** What the clips written from patterns say they were made by – until their notes are changed by hand. */
const BY = 'live-coding';
const isOurs = (clip: { made?: { by: string } }) => clip.made?.by === BY;
const LANGUAGE = `A line for each part, \`<part>: <steps>\`, parts: ${Object.keys(PARTS).join(', ')}; \`tempo: 120\` sets the tempo. All lines sound at the same time, over and over; what follows later stands in the same line behind \`|\`. The steps share one bar evenly: \`drums: kick hihat snare hihat\`. \`r\` rest, \`_\` holds on, \`[a b]\` two in one step, \`(c e g)\` together, \`"Am"\` a chord, \`|\` next bar, \`<a b>\` another one each time, \`*2\` twice, \`kick(3,8)\` three spread over eight; behind the steps \`.fast 2 .slow 2 .reverse .up 12 .down 12 .volume 60 .every 4 reverse\`.`;
let live: ReturnType<typeof createLive> | undefined;

/** Live coding: short patterns as text that sound while they are written, and become tracks of a song. */
export const liveCodingPlugin: Plugin = {
  manifest: {
    id: 'live-coding',
    name: 'live-coding.name',
    description: 'live-coding.description',
    icon,
    version: '1.4.0',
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
    const { song, store } = ctx.services.get('audio');
    /** An empty song is a few bars long. */
    const endOfSong = async () =>
      (await songEnd(ctx.project.get(), (id) => store.info(id))) || timelineOf(ctx.project.get()).barStart(BARS);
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
      id: 'live-coding.check',
      title: 'live-coding.commands.check',
      palette: false,
      readOnly: true,
      description: 'Whether patterns can be read; fails with the first line that cannot.',
      params: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
      run: (p: { text: string }) => void read(p?.text),
    });
    ctx.commands.register({
      id: 'live-coding.play',
      title: 'live-coding.commands.play',
      palette: false,
      description: `Plays patterns over and over; what plays already changes without a stop. \`withSong\`: together with the open song, in its tempo and bars. ${LANGUAGE}`,
      params: { type: 'object', properties: { text: { type: 'string' }, withSong: { type: 'boolean' } }, required: ['text'] },
      run: async (p: { text: string; withSong?: boolean }) => {
        const program = read(p?.text);
        if (!p.withSong) {
          if (song.playing) {
            await run('song.stop', undefined);
          }
          await made.play(program);
          return;
        }
        const { bar, barStart } = timelineOf(ctx.project.get());
        // whole bars, so that both begin again together
        const end = barStart(bar((await endOfSong()) - 1) + 1);
        if (!song.playing && song.positionTick >= end) {
          song.seek(0);
        }
        await made.play(program, made.withSong() || song.loop ? {} : { end });
        if (made.withSong() && !song.playing) {
          await run('song.play', {});
        }
      },
    });
    ctx.commands.register({
      id: 'live-coding.stop',
      title: 'live-coding.commands.stop',
      palette: false,
      description: 'Stops the patterns, and the song if they play with it.',
      run: async () => {
        if (made.withSong()) {
          await run('song.stop', undefined);
        }
        made.stop();
      },
    });
    ctx.commands.register({
      id: 'live-coding.add',
      title: 'live-coding.commands.add',
      palette: false,
      undoable: true,
      description: `Writes patterns into the open song as notes, a new track for each part; a song without tracks takes their tempo too. To change patterns written before, send all of them again with \`again\`. Returns the ids of the tracks. ${LANGUAGE}`,
      params: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          bars: { type: 'integer', minimum: 1, maximum: MOST_BARS, description: 'Default: to the end of the song, 4 if that is empty' },
          startTick: { type: 'number', minimum: 0 },
          again: { type: 'boolean', description: 'In place of what patterns wrote before, where nobody changed a note' },
        },
        required: ['text'],
      },
      run: async (p: { text: string; bars?: number; startTick?: number; again?: boolean }) => {
        const { bpm, lines } = read(p?.text);
        // what patterns wrote before, by track
        const before = ctx.project.get().tracks.flatMap((t) => {
          if (!p.again || t.kind !== 'instrument' || !t.clips.some(isOurs)) {
            return [];
          }
          return [{ id: t.id, clips: t.clips.filter(isOurs), others: t.clips.filter((c) => !isOurs(c)) }];
        });
        const old = before.flatMap((t) => t.clips);
        const startTick = p.startTick ?? (old.length ? Math.min(...old.map((c) => c.startTick)) : 0);
        const { bar: barOf, barStart } = timelineOf(ctx.project.get());
        const first = barOf(startTick);
        const end = old.length ? Math.max(...old.map((c) => c.startTick + c.lengthTicks)) : await endOfSong();
        const left = barOf(end - 1) + 1 - first;
        const bars = p.bars ?? (left > 0 ? Math.min(MOST_BARS, left) : BARS);
        if (!Number.isInteger(bars) || bars < 1 || bars > MOST_BARS) {
          throw new AppError('live-coding.bars', `Between 1 and ${MOST_BARS} bars`, { most: MOST_BARS });
        }
        const alone = ctx.project.get().tracks.every((t) => before.some((b) => b.id === t.id && !b.others.length));
        // written again without a tempo, the song keeps its own
        if (alone && (!before.length || /^\s*tempo\s*:/im.test(p.text))) {
          await run('project.setTempo', { bpm });
        }
        const parts = new Map<string, Line[]>();
        lines.forEach((line) => parts.set(line.part, [...(parts.get(line.part) ?? []), line]));
        const ids: string[] = [];
        const lengthTicks = barStart(first + bars) - barStart(first);
        for (const [part, of] of parts) {
          const notes = Array.from({ length: bars }, (_, bar) =>
            of.flatMap((line) => {
              const start = barStart(first + bar) - barStart(first);
              return notesOfBar(line, bar, barStart(first + bar + 1) - barStart(first + bar)).map((n) => {
                const tick = start + n.tick;
                return { ...n, tick, durationTicks: Math.min(n.durationTicks, lengthTicks - tick) };
              });
            }),
          ).flat();
          const name = ctx.i18n.t(`live-coding.parts.${part}`);
          // the track of this part stays, with its place in the mix
          const there = before.findIndex((t) => t.clips.some((c) => c.made?.how.part === part));
          const [track] = there < 0 ? [] : before.splice(there, 1);
          const trackId =
            track?.id ?? (await run<string>('track.addLike', { track: { kind: 'instrument', name, instrument: PARTS[part]!.instrument } }));
          const clip = { startTick, lengthTicks, notes, made: { by: BY, how: { part } } };
          await run('noteClip.setAll', { trackId, clips: [...(track?.others ?? []), clip] });
          ids.push(trackId);
        }
        for (const { id, others } of before) {
          await (others.length ? run('noteClip.setAll', { trackId: id, clips: others }) : run('track.remove', { id }));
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
