import { chordTonesOf, type Note, type NoteContext, type NoteEffectType } from '@/plugin-api';

const mod12 = (pc: number) => ((pc % 12) + 12) % 12;
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] } as const;
const PENTATONIC = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] } as const;

/** The pitch nearest to one whose class is among `pcs`; of two as near the lower. */
export function nearest(pitch: number, pcs: readonly number[]): number {
  for (let by = 0; by < 12; by++) {
    const found = [pitch - by, pitch + by].find((p) => pcs.includes(mod12(p)));
    if (found !== undefined) {
      return found;
    }
  }
  return pitch;
}
const scaleOf = ({ key }: NoteContext, scale: Record<'major' | 'minor', readonly number[]> = SCALES) =>
  scale[key.mode].map((step) => mod12(key.tonic + step));

const choice = (values: readonly number[], name: string, ids: readonly string[]) =>
  values.map((value, i) => ({ value, name: `midi-effects.${name}.${ids[i]}` }));

/** What notes may be: those of the key, five of them, or those of the chord that sounds. */
const [KEY, FIVE, CHORD] = [0, 1, 2] as const;
export const scale: NoteEffectType = {
  id: 'midi-effects.scale',
  name: 'midi-effects.scale.name',
  hint: 'midi-effects.scale.hint',
  params: [
    {
      id: 'to',
      name: 'midi-effects.scale.to',
      min: KEY,
      max: CHORD,
      default: KEY,
      options: choice([KEY, FIVE, CHORD], 'scale.options', ['key', 'five', 'chord']),
    },
  ],
  presets: [
    { id: 'key', name: 'midi-effects.scale.options.key', params: { to: KEY } },
    { id: 'five', name: 'midi-effects.scale.options.five', params: { to: FIVE } },
    { id: 'chord', name: 'midi-effects.scale.options.chord', params: { to: CHORD } },
  ],
  apply: (notes, { to }, context) =>
    notes.map((n) => {
      const chord = to === CHORD ? chordTonesOf(context.chordAt(n.tick))?.tones : undefined;
      return { ...n, pitch: nearest(n.pitch, chord ?? scaleOf(context, to === FIVE ? PENTATONIC : SCALES)) };
    }),
};

const [IN_KEY, MAJOR, MINOR, POWER, OCTAVE] = [0, 1, 2, 3, 4] as const;
const SHAPES: Record<number, readonly number[]> = { [MAJOR]: [0, 4, 7], [MINOR]: [0, 3, 7], [POWER]: [0, 7, 12], [OCTAVE]: [0, 12] };
export const chords: NoteEffectType = {
  id: 'midi-effects.chords',
  name: 'midi-effects.chords.name',
  hint: 'midi-effects.chords.hint',
  params: [
    {
      id: 'shape',
      name: 'midi-effects.chords.shape',
      min: IN_KEY,
      max: OCTAVE,
      default: IN_KEY,
      options: choice([IN_KEY, MAJOR, MINOR, POWER, OCTAVE], 'chords.options', ['key', 'major', 'minor', 'power', 'octave']),
    },
    { id: 'seventh', name: 'midi-effects.chords.seventh', min: 0, max: 1, default: 0, options: choice([0, 1], 'chords', ['no', 'yes']) },
    { id: 'open', name: 'midi-effects.chords.open', min: 0, max: 1, default: 0, options: choice([0, 1], 'chords', ['no', 'yes']) },
    { id: 'strum', name: 'midi-effects.chords.strum', min: 0, max: 120, step: 10, default: 0 },
  ],
  presets: [
    { id: 'key', name: 'midi-effects.chords.options.key', params: { shape: IN_KEY, seventh: 0, open: 0, strum: 0 } },
    { id: 'rich', name: 'midi-effects.chords.rich', params: { shape: IN_KEY, seventh: 1, open: 1, strum: 20 } },
    { id: 'power', name: 'midi-effects.chords.options.power', params: { shape: POWER, seventh: 0, open: 0, strum: 0 } },
    { id: 'octave', name: 'midi-effects.chords.options.octave', params: { shape: OCTAVE, seventh: 0, open: 0, strum: 0 } },
  ],
  apply(notes, { shape, seventh, open, strum }, context) {
    const pcs = scaleOf(context);
    const inKey = (pitch: number) => {
      const root = nearest(pitch, pcs);
      const at = pcs.indexOf(mod12(root));
      // thirds on top of each other, in the scale
      return [0, 2, 4, ...(seventh ? [6] : [])].map((step) => root + mod12(pcs[(at + step) % 7]! - root));
    };
    const made = notes.flatMap((n) => {
      const fixed = SHAPES[shape!]?.map((by) => n.pitch + by);
      const third = shape === MAJOR || shape === MINOR;
      const pitches = fixed ? [...fixed, ...(third && seventh ? [n.pitch + (shape === MAJOR ? 11 : 10)] : [])] : inKey(n.pitch);
      if (open && pitches.length > 2) {
        pitches[1]! += 12;
      }
      return [...pitches]
        .sort((a, b) => a - b)
        .map((pitch, i) => ({ ...n, pitch, tick: n.tick + i * strum!, durationTicks: n.durationTicks - i * strum! }));
    });
    return single(made.filter((n) => n.durationTicks > 0));
  },
};
/** The same pitch at the same time is one note: two would be a louder one. */
const single = (notes: Note[]): Note[] => [...new Map(notes.map((n) => [`${n.tick}:${n.pitch}`, n])).values()];

const [UP, DOWN, UP_DOWN, PLAYED] = [0, 1, 2, 3] as const;
const RATES = [960, 480, 320, 240, 160, 120] as const;
/** Steps that one press of keys may make: an hour-long note is no reason to hang. */
const MOST = 20_000;
export const arp: NoteEffectType = {
  id: 'midi-effects.arp',
  name: 'midi-effects.arp.name',
  hint: 'midi-effects.arp.hint',
  repeats: true,
  params: [
    {
      id: 'order',
      name: 'midi-effects.arp.order',
      min: UP,
      max: PLAYED,
      default: UP,
      options: choice([UP, DOWN, UP_DOWN, PLAYED], 'arp.orders', ['up', 'down', 'upDown', 'played']),
    },
    {
      id: 'rate',
      name: 'midi-effects.arp.rate',
      min: 120,
      max: 960,
      default: 240,
      options: choice(RATES, 'arp.rates', ['r4', 'r8', 'r8t', 'r16', 'r16t', 'r32']),
    },
    { id: 'octaves', name: 'midi-effects.arp.octaves', min: 1, max: 4, step: 1, default: 1 },
    { id: 'gate', name: 'midi-effects.arp.gate', min: 10, max: 100, step: 5, default: 80, unit: '%' },
  ],
  presets: [
    { id: 'up', name: 'midi-effects.arp.orders.up', params: { order: UP, rate: 240, octaves: 1, gate: 80 } },
    { id: 'calm', name: 'midi-effects.arp.calm', params: { order: UP_DOWN, rate: 480, octaves: 1, gate: 100 } },
    { id: 'wide', name: 'midi-effects.arp.wide', params: { order: UP_DOWN, rate: 240, octaves: 2, gate: 60 } },
    { id: 'fast', name: 'midi-effects.arp.fast', params: { order: UP, rate: 120, octaves: 2, gate: 50 } },
  ],
  apply(notes, { order, rate, octaves, gate }) {
    if (!notes.length) {
      return [];
    }
    const step = rate!;
    const end = notes.reduce((last, n) => Math.max(last, n.tick + n.durationTicks), 0);
    const start = Math.round(Math.min(...notes.map((n) => n.tick)) / step) * step;
    const out: Note[] = [];
    let keys = '';
    let index = 0;
    for (let tick = start; tick < end && (tick - start) / step < MOST; tick += step) {
      // a key counts from the step it is nearest to
      const held = notes.filter((n) => n.tick <= tick + step / 2 && n.tick + n.durationTicks > tick + 1);
      const now = held.map((n) => `${n.pitch}@${n.tick}`).join();
      index = now === keys ? index + 1 : 0;
      keys = now;
      if (!held.length) {
        continue;
      }
      const row = order === PLAYED ? [...held].sort((a, b) => a.tick - b.tick) : [...held].sort((a, b) => a.pitch - b.pitch);
      const up = Array.from({ length: octaves! }, (_, octave) => row.map((n) => ({ ...n, pitch: n.pitch + octave * 12 }))).flat();
      const line = order === DOWN ? [...up].reverse() : order === UP_DOWN ? [...up, ...up.slice(1, -1).reverse()] : up;
      const note = line[index % line.length]!;
      out.push({ ...note, tick, durationTicks: Math.max(1, Math.round((step * gate!) / 100)) });
    }
    return out;
  },
};

/** In the order they make sense one after the other. */
export const NOTE_EFFECTS = [scale, chords, arp];
