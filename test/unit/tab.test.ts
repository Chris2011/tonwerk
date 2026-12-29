import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { registerClipCommands } from '@/project/clipCommands';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { createTrack } from '@/project/schema';
import { asTabTrack, tabOf } from '@/project/tab';
import { registerTabCommands } from '@/project/tabCommands';
import { registerTimeCommands } from '@/project/timeCommands';
import { timelineOf } from '@/project/timeline';
import { PPQ, type ClipTab, type InstrumentTrack, type TabBeat } from '@/project/types';

const BAR = PPQ * 4;
const beat = (duration: TabBeat['duration'], string?: number, fret = 0): TabBeat => ({
  duration,
  dots: 0,
  rest: string === undefined,
  notes: string === undefined ? [] : [{ string, fret }],
});
const tab = (...bars: TabBeat[][]): ClipTab => ({
  instrument: 'guitar',
  tuning: [40, 45, 50, 55, 59, 64],
  capo: 0,
  measures: bars.map((beats) => ({ beats })),
});

describe('tabs of note clips', () => {
  beforeEach(() => setActivePinia(createPinia()));

  async function setUp() {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const info = async () => ({ sampleRate: 1000, frames: 1000 });
    registerClipCommands(commands, store, info);
    registerTabCommands(commands, store);
    registerTimeCommands(commands, store, info);
    store.project.tracks = [createTrack('instrument', 'Guitar')];
    const run = async <R>(id: string, params: unknown): Promise<R> => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const track = () => store.project.tracks[0] as InstrumentTrack;
    const add = (startTick: number) =>
      run<string>('noteClip.add', {
        trackId: track().id,
        startTick,
        lengthTicks: BAR,
        notes: [{ tick: 0, durationTicks: PPQ, pitch: 43, velocity: 30 }],
      });
    const readable = (i = 0) => tabOf(track().clips[i]!, timelineOf(store.project), PPQ);
    return { store, history, run, track, add, readable };
  }

  it('writes a tab: the notes follow, how hard they were played stays, undo brings the old ones back', async () => {
    const { run, history, track, add, readable } = await setUp();
    const id = await add(BAR);
    await run('noteClip.setTab', { id, tab: tab([beat(4, 0, 3), beat(4, 5, 1), beat(2)], [beat(1, 1)]) });
    expect(track().clips[0]).toMatchObject({ lengthTicks: 2 * BAR });
    expect(track().clips[0]!.notes.map((n) => [n.tick, n.durationTicks, n.pitch, n.velocity])).toEqual([
      [0, PPQ, 43, 30],
      [PPQ, PPQ, 65, 92],
      [BAR, BAR, 45, 92],
    ]);
    expect(readable()?.first).toBe(1);
    history.undo();
    expect(track().clips[0]!.notes).toHaveLength(1);
    expect(readable()).toBeUndefined();
  });

  it('refuses what is no tab, and changes nothing', async () => {
    const { run, track, add } = await setUp();
    const id = await add(0);
    const off = await add(BAR + PPQ);
    const good = tab([beat(1, 0)]);
    for (const p of [
      { id, tab: undefined },
      { id, tab: tab() },
      { id, tab: tab([beat(4, 6)]) },
      { id, tab: tab([beat(4, 0, 99)]) },
      { id, tab: tab([{ ...beat(4, 0), duration: 3 as TabBeat['duration'] }]) },
      { id, tab: { ...good, tuning: [] } },
      { id: off, tab: good },
    ]) {
      await expect(run('noteClip.setTab', p)).rejects.toMatchObject({ code: 'tab.invalid' });
    }
    await expect(run('noteClip.setTab', { id: 'x', tab: good })).rejects.toMatchObject({ code: 'clip.notFound' });
    expect(track().clips.every((c) => !c.tab)).toBe(true);
  });

  it('notes changed elsewhere win over the tab', async () => {
    const { run, add, readable } = await setUp();
    const id = await add(0);
    await run('noteClip.setTab', { id, tab: tab([beat(1, 0)]) });
    expect(readable()).toBeDefined();
    await run('noteClip.setNotes', { id, notes: [{ tick: 0, durationTicks: 10, pitch: 50 }] });
    expect(readable()).toBeUndefined();
  });

  it('bars copied keep their tab, a tab cut in the middle becomes notes', async () => {
    const { store, run, track, add } = await setUp();
    const id = await add(0);
    await run('noteClip.setTab', { id, tab: tab([beat(1, 0)], [beat(1, 1)]) });
    await run('time.insert', { atBar: 0, bars: 1 });
    expect(asTabTrack(track(), store.project)?.measures).toEqual([{ beats: [] }, { beats: [beat(1, 0)] }, { beats: [beat(1, 1)] }]);
    await run('time.remove', { startBar: 1, endBar: 2 });
    expect(track().clips.map((c) => [c.startTick, 'tab' in c, c.notes.length])).toEqual([[BAR, false, 1]]);
    expect(asTabTrack(track(), store.project)).toBeUndefined();
  });
});
