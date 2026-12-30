import type { CommandRegistry } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import type { ProjectStore } from './projectStore';
import { playedTab } from './tab';
import { timelineOf } from './timeline';
import type { ClipTab, TabBeat } from './types';

const DURATIONS = [1, 2, 4, 8, 16, 32, 64];
const MAX_FRET = 36;
const whole = (value: unknown, low: number, high: number) => Number.isInteger(value) && Number(value) >= low && Number(value) <= high;

/** A tab as given by a caller, checked; a copy of its own, free of Vue's proxies. */
export function tabFrom(given: unknown): ClipTab {
  const { instrument, tuning, capo = 0, measures } = JSON.parse(JSON.stringify(given ?? {})) as Partial<ClipTab>;
  const fine = (beat: TabBeat) =>
    DURATIONS.includes(beat?.duration) &&
    whole(beat.dots, 0, 2) &&
    (beat.tuplet === undefined || (beat.tuplet.length === 2 && beat.tuplet.every((n) => whole(n, 1, 32)))) &&
    Array.isArray(beat.notes) &&
    beat.notes.every((n) => whole(n?.string, 0, tuning!.length - 1) && whole(n.fret, 0, MAX_FRET));
  const strung = Array.isArray(tuning) && tuning.length > 0 && tuning.every((pitch) => whole(pitch, 0, 127 - MAX_FRET));
  if (
    !strung ||
    !whole(capo, 0, 24) ||
    !Array.isArray(measures) ||
    !measures.every((m) => [m?.beats, m?.second ?? []].every((beats) => Array.isArray(beats) && beats.every(fine)))
  ) {
    throw new AppError('tab.invalid', 'A tab needs strings, and bars of beats with frets on them');
  }
  const bars = measures.map(({ beats, second }) => ({ beats, ...(second?.length && { second }) }));
  return { instrument: String(instrument ?? 'guitar'), tuning, capo, measures: bars };
}

/** Writing tabs: a clip of notes that knows its strings and frets. */
export function registerTabCommands(commands: CommandRegistry, store: ProjectStore): Disposable[] {
  return [
    commands.register({
      id: 'noteClip.setTab',
      title: 'commands.noteClipSetTab',
      palette: false,
      undoable: true,
      description:
        'Writes a note clip as a tab: its notes become what the tab sounds like. The clip must begin with a bar. `tuning`: a MIDI note per string, lowest first; `measures`: bars of beats `{ duration (1 whole … 64), dots, tuplet?: [3, 2], rest, notes: [{ string (0 the lowest), fret, techniques?: [{ type }] }] }`; `second` beside `beats` is a second voice, the bass below a melody.',
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Clip id' },
          tab: {
            type: 'object',
            properties: {
              instrument: { type: 'string', description: 'guitar, bass or ukulele' },
              tuning: { type: 'array', items: { type: 'integer' } },
              capo: { type: 'integer', minimum: 0 },
              measures: { type: 'array', items: { type: 'object' } },
            },
            required: ['tuning', 'measures'],
          },
        },
        required: ['id', 'tab'],
      },
      run: (p: { id: string; tab: unknown }) => {
        const clip = store.project.tracks.flatMap((t) => (t.kind === 'instrument' ? t.clips : [])).find((c) => c.id === p?.id);
        if (!clip) {
          throw new AppError('clip.notFound', 'No note clip has this id', { id: String(p?.id) });
        }
        const tab = tabFrom(p.tab);
        const timeline = timelineOf(store.project);
        const first = timeline.bar(clip.startTick);
        if (timeline.barStart(first) !== clip.startTick || !tab.measures.length) {
          throw new AppError('tab.invalid', 'A tab begins with a bar and has at least one');
        }
        const { notes, lengthTicks } = playedTab(tab, timeline, first, store.project.ppq);
        // how hard a note was played stays
        const loud = new Map(clip.notes.map((n) => [`${n.tick} ${n.pitch}`, n.velocity]));
        clip.notes = notes.map((n) => ({ ...n, velocity: loud.get(`${n.tick} ${n.pitch}`) ?? n.velocity }));
        clip.lengthTicks = lengthTicks;
        clip.tab = tab;
        delete clip.made;
      },
    }),
  ];
}
