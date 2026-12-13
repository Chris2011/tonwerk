import type { CommandRegistry, JsonSchema } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import type { ProjectStore } from './projectStore';
import { newId } from './schema';
import { timelineOf } from './timeline';
import { cutAt, extract, insertTime, place, removeTime, tidyTempos, type TimeContext } from './timeEdit';

const BAR = { type: 'integer', minimum: 0, description: 'Zero-based bar' } satisfies JsonSchema;

/** Editing time over every track, in whole bars: remove, insert, move or copy bars. `sourceOf`: a recording's rate. */
export function registerTimeCommands(
  commands: CommandRegistry,
  store: ProjectStore,
  sourceOf: (sourceId: string) => Promise<{ sampleRate: number }>,
): Disposable[] {
  /** The tick of a bar, and what time edits need – once the song allows them. */
  async function prepare(): Promise<{ tickOf: (bar: number) => number; c: TimeContext }> {
    const project = store.project;
    // shortcut: one meter and no tab or chord tracks (they count in bars and beats, not ticks); lift when needed
    if (project.meterMap.length > 1 || project.tracks.some((t) => t.kind === 'tab' || t.kind === 'chords')) {
      throw new AppError('time.unsupported', 'Bars can be edited only in a song of one meter without tab or chord tracks');
    }
    const ids = new Set(
      project.tracks
        .flatMap((t) => (t.kind === 'audio' ? [t.clips, ...(t.takes ?? []).map((take) => take.clips)].flat() : []))
        .map((c) => c.sourceId),
    );
    const rates = new Map(await Promise.all([...ids].map(async (id) => [id, (await sourceOf(id)).sampleRate] as const)));
    const timeline = timelineOf(project);
    return { tickOf: (bar) => timeline.barStart(bar), c: { ms: (tick) => timeline.ms(tick), rateOf: (id) => rates.get(id)!, newId } };
  }
  const bars = (...values: number[]) => {
    if (!values.every((v) => Number.isInteger(v) && v >= 0)) {
      throw new AppError('time.invalid', 'Bars are whole numbers from 0');
    }
  };

  return [
    commands.register({
      id: 'time.remove',
      title: 'commands.timeRemove',
      palette: false,
      undoable: true,
      description: 'Removes bars from the song over every track; what follows moves up.',
      params: { type: 'object', properties: { startBar: BAR, endBar: BAR }, required: ['startBar', 'endBar'] },
      run: async (p: { startBar: number; endBar: number }) => {
        bars(p?.startBar, p?.endBar);
        if (!(p.endBar > p.startBar)) {
          throw new AppError('time.invalid', 'The range needs at least one bar');
        }
        const { tickOf, c } = await prepare();
        const [start, end] = [tickOf(p.startBar), tickOf(p.endBar)];
        cutAt(store.project, start, c);
        cutAt(store.project, end, c);
        removeTime(store.project, start, end);
        tidyTempos(store.project);
      },
    }),
    commands.register({
      id: 'time.insert',
      title: 'commands.timeInsert',
      palette: false,
      undoable: true,
      description: 'Inserts empty bars before `atBar` over every track; what follows moves back.',
      params: { type: 'object', properties: { atBar: BAR, bars: { type: 'integer', minimum: 1 } }, required: ['atBar', 'bars'] },
      run: async (p: { atBar: number; bars: number }) => {
        bars(p?.atBar, p?.bars);
        if (!(p.bars > 0)) {
          throw new AppError('time.invalid', 'Insert at least one bar');
        }
        const { tickOf, c } = await prepare();
        const at = tickOf(p.atBar);
        cutAt(store.project, at, c);
        insertTime(store.project, at, tickOf(p.atBar + p.bars) - at);
        tidyTempos(store.project);
      },
    }),
    commands.register({
      id: 'time.move',
      title: 'commands.timeMove',
      palette: false,
      undoable: true,
      description:
        'Moves bars over every track to before `toBar` (counted in the song as it is now), or copies them there with `copy`; the song makes room.',
      params: {
        type: 'object',
        properties: { startBar: BAR, endBar: BAR, toBar: BAR, copy: { type: 'boolean' } },
        required: ['startBar', 'endBar', 'toBar'],
      },
      run: async (p: { startBar: number; endBar: number; toBar: number; copy?: boolean }) => {
        bars(p?.startBar, p?.endBar, p?.toBar);
        if (!(p.endBar > p.startBar) || (!p.copy && p.toBar > p.startBar && p.toBar < p.endBar)) {
          throw new AppError('time.invalid', 'Bars cannot move into themselves');
        }
        const { tickOf, c } = await prepare();
        const [start, end] = [tickOf(p.startBar), tickOf(p.endBar)];
        let to = tickOf(p.toBar);
        cutAt(store.project, start, c);
        cutAt(store.project, end, c);
        const piece = extract(store.project, start, end);
        if (!p.copy) {
          removeTime(store.project, start, end);
          to = to >= end ? to - piece.length : to;
        }
        cutAt(store.project, to, c);
        insertTime(store.project, to, piece.length);
        place(store.project, piece, to, c, !!p.copy);
        tidyTempos(store.project);
      },
    }),
  ];
}
