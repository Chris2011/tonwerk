import { AppError, type PluginContext } from '@/plugin-api';

/** A knob of simple mode: which effect it turns, which of its knobs from where to where, and where it rests. */
export interface SmartKnob {
  id: 'bright' | 'warm' | 'punch' | 'room';
  effect: string;
  maps: { knob: string; from: number; to: number }[];
  /** Its place before it was turned: the effect as it is when added. */
  rest: number;
}

/** The four knobs every track has in simple mode, in plain words. */
export const SMART_KNOBS: readonly SmartKnob[] = [
  { id: 'bright', effect: 'fx-basic.eq', maps: [{ knob: 'high', from: -6, to: 6 }], rest: 0.5 },
  { id: 'warm', effect: 'fx-basic.eq', maps: [{ knob: 'low', from: -4, to: 6 }], rest: 0.4 },
  {
    id: 'punch',
    effect: 'fx-basic.compressor',
    maps: [
      { knob: 'threshold', from: 0, to: -30 },
      { knob: 'makeup', from: 0, to: 8 },
    ],
    rest: 0,
  },
  { id: 'room', effect: 'fx-basic.reverb', maps: [{ knob: 'mix', from: 0, to: 60 }], rest: 0 },
];

/** The name a knob of simple mode has as a smart control: its i18n key. */
export const smartName = (id: SmartKnob['id']): string => `mixer.smart.${id}`;

/** A smart control as the open song shows it. */
export interface Knob {
  readonly id: string;
  readonly name: string;
  readonly value: number;
  readonly maps: readonly { readonly target: string; readonly from: number; readonly to: number }[];
}

interface TrackLike {
  readonly id: string;
  readonly inserts: readonly { readonly id: string; readonly effect: string; readonly key?: string }[];
  readonly controls?: readonly Knob[];
}

/** Where a knob of simple mode is: its smart control's place, else where it rests. */
export const placeOf = (track: TrackLike, knob: SmartKnob): number =>
  track.controls?.find((c) => c.name === smartName(knob.id))?.value ?? knob.rest;

/**
 * `mixer.smart`: turns a knob of simple mode. The first time it puts its effect on the track (or takes the one there)
 * and makes the smart control behind it; one undo step, a turn of the knob one too.
 */
export function registerSmart(ctx: PluginContext): void {
  async function run<R>(id: string, params: unknown): Promise<R> {
    const result = await ctx.commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
  ctx.commands.register({
    id: 'mixer.smart',
    title: 'mixer.commands.smart',
    palette: false,
    undoable: true,
    merge: (p: { trackId: string; knob: string }) => `mixer.smart:${p?.trackId}:${p?.knob}`,
    description:
      'Turns one of the knobs every track has in simple mode – `bright`, `warm`, `punch` or `room` – to `value` (0 … 1); the effect it needs is put on the track the first time.',
    params: {
      type: 'object',
      properties: {
        trackId: { type: 'string' },
        knob: { type: 'string', enum: SMART_KNOBS.map((k) => k.id) },
        value: { type: 'number', minimum: 0, maximum: 1 },
      },
      required: ['trackId', 'knob', 'value'],
    },
    run: async (p: { trackId: string; knob: SmartKnob['id']; value: number }) => {
      const knob = SMART_KNOBS.find((k) => k.id === p?.knob);
      const track = (): TrackLike | undefined => ctx.project.get().tracks.find((t) => t.id === p.trackId);
      if (!knob || !track()) {
        throw new AppError('control.invalid', 'One of the knobs bright, warm, punch or room, on a track');
      }
      const slot =
        track()!.inserts.find((s) => s.effect === knob.effect && !s.key)?.id ??
        (await run<string>('insert.add', { trackId: p.trackId, effect: knob.effect }));
      const maps = knob.maps.map((m) => ({ target: `insert:${slot}:${m.knob}`, from: m.from, to: m.to }));
      const name = smartName(knob.id);
      const control = track()!.controls?.find((c) => c.name === name);
      const id = control?.id ?? (await run<string>('control.add', { trackId: p.trackId, name, maps }));
      if (control && JSON.stringify(control.maps) !== JSON.stringify(maps)) {
        await run('control.set', { trackId: p.trackId, id, maps });
      }
      await run('control.set', { trackId: p.trackId, id, value: p.value });
    },
  });
}
