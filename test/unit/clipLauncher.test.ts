import { describe, expect, it } from 'vitest';
import { gridOf, launch, nextBar, notesOfRuns, type Slot } from '@/plugins/builtin/clip-launcher/grid';
import type { Project } from '@/project/types';

const BAR = 3840;
const note = (tick: number, pitch = 60, durationTicks = 480) => ({ tick, pitch, durationTicks, velocity: 100 });

describe('clip launcher', () => {
  it('makes a grid of the instrument tracks by part, with notes from the part’s start and none past its end', () => {
    const tracks = [
      {
        id: 'drums',
        kind: 'instrument',
        name: 'Drums',
        instrument: { instrumentId: 'gm-drums' },
        clips: [{ id: 'c', startTick: BAR, lengthTicks: 2 * BAR, notes: [note(0, 36), note(BAR + 100, 38, 9999), note(3 * BAR, 42)] }],
      },
      { id: 'voice', kind: 'audio', name: 'Voice', clips: [] },
    ] as unknown as Project['tracks'];
    const grid = gridOf({ tracks }, [
      { startTick: 0, endTick: BAR },
      { startTick: BAR, endTick: 3 * BAR },
    ]);
    expect(grid.map((c) => c.trackId)).toEqual(['drums']);
    expect(grid[0]!.slots[0]).toBeUndefined();
    // the note after the clip's end is not heard; a long one ends with the part
    expect(grid[0]!.slots[1]).toEqual({ lengthTicks: 2 * BAR, notes: [note(0, 36), note(BAR + 100, 38, BAR - 100)] });
  });

  it('plays a slot over and over, and one launched later takes over on its bar', () => {
    const a: Slot = { lengthTicks: BAR, notes: [note(0, 60)] };
    const b: Slot = { lengthTicks: 2 * BAR, notes: [note(0, 72), note(BAR, 74)] };
    let runs = launch([], 0, 0, a);
    expect(nextBar(BAR + 1, BAR)).toBe(2 * BAR);
    expect(nextBar(2 * BAR, BAR)).toBe(2 * BAR);
    runs = launch(runs, 2 * BAR, 1, b);
    expect(notesOfRuns(runs, 0, 5 * BAR).map((n) => [n.tick, n.pitch])).toEqual([
      [0, 60],
      [BAR, 60],
      [2 * BAR, 72],
      [3 * BAR, 74],
      [4 * BAR, 72],
    ]);
    // a window in the middle of a pass
    expect(notesOfRuns(runs, 3 * BAR - 1, 3 * BAR + 1).map((n) => n.pitch)).toEqual([74]);
  });

  it('stops on a bar: what would sound past it does not, a held note ends there', () => {
    const held: Slot = { lengthTicks: BAR, notes: [note(0, 50, BAR)] };
    const runs = launch(launch([], 0, 0, held), BAR / 2, -1);
    expect(notesOfRuns(runs, 0, 4 * BAR)).toEqual([note(0, 50, BAR / 2)]);
  });
});
