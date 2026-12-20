import type { CommandRegistry } from '@/commands/registry';
import type { ProjectStore } from '@/project/projectStore';
import { newId } from '@/project/schema';
import type { InstrumentTrack, NoteEffectSlot } from '@/project/types';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';

/** Note effects an instrument track has at the most. */
const MAX = 8;
const TRACK = { type: 'string', description: 'An instrument track' } as const;

/** The note effects of an instrument track: what happens to its notes on their way to the instrument. */
export function registerNoteEffectCommands(commands: CommandRegistry, store: ProjectStore): Disposable[] {
  function track(id: string): InstrumentTrack {
    const found = store.project.tracks.find((t) => t.id === id);
    if (found?.kind !== 'instrument') {
      throw new AppError('track.notFound', 'No instrument track with this id', { id: String(id) });
    }
    return found;
  }
  function find(trackId: string, id: string): { slots: NoteEffectSlot[]; at: number } {
    const slots = track(trackId).noteEffects ?? [];
    const at = slots.findIndex((slot) => slot.id === id);
    if (at < 0) {
      throw new AppError('insert.notFound', 'Note effect not found', { id: String(id) });
    }
    return { slots, at };
  }
  const numbers = (given: unknown): Record<string, number> =>
    Object.fromEntries(Object.entries(given ?? {}).filter((entry): entry is [string, number] => Number.isFinite(entry[1])));

  return [
    commands.register({
      id: 'noteEffect.add',
      title: 'commands.noteEffectAdd',
      palette: false,
      undoable: true,
      description:
        'Puts a note effect (arpeggiator, chords …) before the instrument of a track, at the end of the row or at place `at`; returns its id.',
      params: {
        type: 'object',
        properties: {
          trackId: TRACK,
          effect: { type: 'string', description: 'Id from the noteEffects service' },
          params: { type: 'object', description: 'Knobs by id; the others at their defaults' },
          at: { type: 'integer', minimum: 0 },
        },
        required: ['trackId', 'effect'],
      },
      run: (p: { trackId: string; effect: string; params?: Record<string, number>; at?: number }) => {
        const slots = (track(p?.trackId).noteEffects ??= []);
        if (slots.length >= MAX) {
          throw new AppError('insert.full', 'A track has eight note effects at the most');
        }
        if (!p.effect || typeof p.effect !== 'string') {
          throw new AppError('insert.invalid', 'A slot needs an effect');
        }
        const id = newId();
        slots.splice(p.at ?? slots.length, 0, { id, effect: p.effect, bypass: false, params: numbers(p.params) });
        return id;
      },
    }),
    commands.register({
      id: 'noteEffect.set',
      title: 'commands.noteEffectSet',
      palette: false,
      undoable: true,
      merge: (p: { id: string; params?: Record<string, number> }) =>
        p?.params ? `noteEffect.set:${p.id}:${Object.keys(p.params).sort().join()}` : undefined,
      description: 'Changes a note effect: some of its knobs (the others stay), whether it is bypassed, its place `at` in the row.',
      params: {
        type: 'object',
        properties: {
          trackId: TRACK,
          id: { type: 'string' },
          params: { type: 'object' },
          bypass: { type: 'boolean' },
          at: { type: 'integer', minimum: 0 },
        },
        required: ['trackId', 'id'],
      },
      run: (p: { trackId: string; id: string; params?: Record<string, number>; bypass?: boolean; at?: number }) => {
        const { slots, at } = find(p?.trackId, p.id);
        const now = slots[at]!;
        const next = { ...now, bypass: p.bypass ?? now.bypass, params: { ...now.params, ...numbers(p.params) } };
        slots.splice(at, 1);
        slots.splice(p.at ?? at, 0, next);
      },
    }),
    commands.register({
      id: 'noteEffect.remove',
      title: 'commands.noteEffectRemove',
      palette: false,
      undoable: true,
      description: 'Takes a note effect away; the notes of the track are as they were.',
      params: { type: 'object', properties: { trackId: TRACK, id: { type: 'string' } }, required: ['trackId', 'id'] },
      run: (p: { trackId: string; id: string }) => {
        const { slots, at } = find(p?.trackId, p.id);
        slots.splice(at, 1);
      },
    }),
  ];
}
