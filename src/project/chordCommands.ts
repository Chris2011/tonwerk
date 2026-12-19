import type { CommandRegistry, JsonSchema } from '@/commands/registry';
import { isChord } from '@/theory/chordSymbols';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import { tidyChords, writeChords } from './chords';
import type { ProjectStore } from './projectStore';
import type { ChordEvent } from './types';

const TICK = { type: 'number', minimum: 0, description: '960 ticks a quarter note' } satisfies JsonSchema;
const CHORD = { type: 'string', description: 'A chord symbol (`Am7`, `C/G`); empty for no chord' } satisfies JsonSchema;

/** The chords of the song: which one sounds from when. Each goes on until the next. */
export function registerChordCommands(commands: CommandRegistry, store: ProjectStore): Disposable[] {
  function checked(given: ChordEvent): ChordEvent {
    const chord = String(given?.chord ?? '').trim();
    const tick = Number(given?.tick);
    if (!(tick >= 0) || (chord && !isChord(chord))) {
      throw new AppError('chords.unknown', 'Not a chord', { text: chord });
    }
    return { tick, chord };
  }
  function keep(chords: ChordEvent[]): void {
    store.project.chords = tidyChords(chords);
  }
  return [
    commands.register({
      id: 'chord.set',
      title: 'commands.chordSet',
      palette: false,
      undoable: true,
      description: 'Sets the chord of the song from a tick on, until the next one there is.',
      params: { type: 'object', properties: { tick: TICK, chord: CHORD }, required: ['tick', 'chord'] },
      run: (p: ChordEvent) => {
        const given = checked(p);
        keep([...(store.project.chords ?? []).filter((c) => c.tick !== given.tick), given]);
      },
    }),
    commands.register({
      id: 'chord.remove',
      title: 'commands.chordRemove',
      palette: false,
      undoable: true,
      description: 'Takes away the chord that begins at a tick; the one before goes on.',
      params: { type: 'object', properties: { tick: TICK }, required: ['tick'] },
      run: (p: { tick: number }) => keep((store.project.chords ?? []).filter((c) => c.tick !== p?.tick)),
    }),
    commands.register({
      id: 'chord.write',
      title: 'commands.chordWrite',
      palette: false,
      undoable: true,
      description:
        'Puts chords between two ticks (default: all of the song) in place of those there; from `endTick` on it goes on as before.',
      params: {
        type: 'object',
        properties: {
          chords: { type: 'array', items: { type: 'object', properties: { tick: TICK, chord: CHORD }, required: ['tick', 'chord'] } },
          startTick: TICK,
          endTick: TICK,
        },
        required: ['chords'],
      },
      run: (p: { chords: ChordEvent[]; startTick?: number; endTick?: number }) => {
        const [start, end] = [p?.startTick ?? 0, p?.endTick ?? Infinity];
        if (!(start >= 0 && end > start)) {
          throw new AppError('time.invalid', 'Chords need a stretch of the song');
        }
        keep(writeChords(store.project.chords ?? [], start, end, (Array.isArray(p?.chords) ? p.chords : []).map(checked)));
      },
    }),
  ];
}
