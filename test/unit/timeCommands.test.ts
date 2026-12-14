import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { createTrack } from '@/project/schema';
import { registerTimeCommands } from '@/project/timeCommands';
import { PPQ, type AudioTrack, type InstrumentTrack } from '@/project/types';

// at 120 BPM and 1000 samples a second a bar (4/4) is 2000 samples
const BAR = PPQ * 4;

describe('time commands', () => {
  beforeEach(() => setActivePinia(createPinia()));

  async function setUp() {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    registerTimeCommands(commands, store, async () => ({ sampleRate: 1000 }));
    const audio = createTrack('audio', 'a') as AudioTrack;
    audio.clips.push({
      id: 'c',
      sourceId: 's',
      startTick: 0,
      offsetSamples: 0,
      lengthSamples: 6000,
      gainDb: 0,
      fadeInSamples: 0,
      fadeOutSamples: 0,
    });
    audio.automation = [{ target: 'volume', points: [{ tick: BAR * 2, value: -6 }] }];
    const keys = createTrack('instrument', 'k') as InstrumentTrack;
    keys.clips.push({
      id: 'n',
      startTick: 0,
      lengthTicks: BAR * 3,
      notes: [0, 1, 2].map((bar) => ({ tick: bar * BAR, durationTicks: PPQ, pitch: 60 + bar, velocity: 100 })),
    });
    store.project.tracks = [audio, keys];
    store.project.sections = [{ id: 'v', name: 'Verse', startTick: BAR, endTick: BAR * 2 }];
    store.project.markers = [{ id: 'm', tick: BAR * 2, name: 'Solo' }];
    const run = async (id: string, params: unknown) => {
      const result = await commands.execute(id, params);
      if (!result.ok) {
        throw result.error;
      }
    };
    const clips = () => [...(store.project.tracks[0] as AudioTrack).clips].sort((a, b) => a.startTick - b.startTick);
    const notes = () =>
      (store.project.tracks[1] as InstrumentTrack).clips
        .flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.pitch]))
        .sort((a, b) => a[0]! - b[0]!);
    return { store, history, run, clips, notes };
  }

  it('removes a bar over every track, and undoes it', async () => {
    const { store, history, run, clips, notes } = await setUp();
    await run('time.remove', { startBar: 1, endBar: 2 });
    expect(clips()).toMatchObject([
      { startTick: 0, offsetSamples: 0, lengthSamples: 2000 },
      { startTick: BAR, offsetSamples: 4000, lengthSamples: 2000 },
    ]);
    expect(notes()).toEqual([
      [0, 60],
      [BAR, 62],
    ]);
    expect(store.project.sections).toEqual([]);
    expect(store.project.markers[0]!.tick).toBe(BAR);
    expect(store.project.tracks[0]!.automation![0]!.points[0]!.tick).toBe(BAR);
    history.undo();
    expect(clips()).toHaveLength(1);
    expect(store.project.sections).toHaveLength(1);
  });

  it('inserts empty bars, what follows moves back', async () => {
    const { store, run, clips, notes } = await setUp();
    await run('time.insert', { atBar: 1, bars: 2 });
    expect(clips()).toMatchObject([
      { startTick: 0, lengthSamples: 2000 },
      { startTick: BAR * 3, offsetSamples: 2000, lengthSamples: 4000 },
    ]);
    expect(notes().map(([tick]) => tick)).toEqual([0, BAR * 3, BAR * 4]);
    expect(store.project.sections[0]).toMatchObject({ startTick: BAR * 3, endTick: BAR * 4 });
  });

  it('inserts bars after a section without making it longer', async () => {
    const { store, run } = await setUp();
    await run('time.insert', { atBar: 2, bars: 1 });
    expect(store.project.sections[0]).toMatchObject({ startTick: BAR, endTick: BAR * 2 });
  });

  it('moves a section behind the next bar, and copies it to the start', async () => {
    const { store, run, notes } = await setUp();
    await run('time.move', { startBar: 1, endBar: 2, toBar: 3 });
    expect(notes()).toEqual([
      [0, 60],
      [BAR, 62],
      [BAR * 2, 61],
    ]);
    expect(store.project.sections).toMatchObject([{ id: 'v', name: 'Verse', startTick: BAR * 2, endTick: BAR * 3 }]);
    expect(store.project.markers[0]!.tick).toBe(BAR);
    await run('time.move', { startBar: 2, endBar: 3, toBar: 0, copy: true });
    expect(notes().map(([, pitch]) => pitch)).toEqual([61, 60, 62, 61]);
    expect(store.project.sections.map((s) => s.startTick)).toEqual([0, BAR * 3]);
  });

  it('keeps the tempo of each bar where it goes', async () => {
    const { store, run } = await setUp();
    store.project.tempoMap = [
      { tick: 0, bpm: 120 },
      { tick: BAR, bpm: 90 },
      { tick: BAR * 2, bpm: 120 },
    ];
    await run('time.move', { startBar: 1, endBar: 2, toBar: 0 });
    expect(store.project.tempoMap).toEqual([
      { tick: 0, bpm: 90 },
      { tick: BAR, bpm: 120 },
    ]);
  });

  it('cuts a ramp where bars are removed, the tempo reached there gliding on', async () => {
    const { store, run } = await setUp();
    store.project.tempoMap = [
      { tick: 0, bpm: 60, ramp: true },
      { tick: BAR * 2, bpm: 120 },
    ];
    await run('time.remove', { startBar: 0, endBar: 1 });
    expect(store.project.tempoMap).toEqual([
      { tick: 0, bpm: 90, ramp: true },
      { tick: BAR, bpm: 120 },
    ]);
  });

  it('refuses what does not fit', async () => {
    const { store, run } = await setUp();
    await expect(run('time.move', { startBar: 0, endBar: 3, toBar: 1 })).rejects.toMatchObject({ code: 'time.invalid' });
    await expect(run('time.remove', { startBar: 1, endBar: 1 })).rejects.toMatchObject({ code: 'time.invalid' });
    store.project.tracks.push(createTrack('tab', 't'));
    await expect(run('time.insert', { atBar: 0, bars: 1 })).rejects.toMatchObject({ code: 'time.unsupported' });
  });
});
