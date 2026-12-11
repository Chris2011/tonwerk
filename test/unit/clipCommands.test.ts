import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { registerClipCommands } from '@/project/clipCommands';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { createTrack } from '@/project/schema';
import { PPQ, type AudioTrack, type InstrumentTrack } from '@/project/types';

const RATE = 1000;

describe('clip commands', () => {
  beforeEach(() => setActivePinia(createPinia()));

  async function setUp() {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn) => history.transact(label, fn));
    registerClipCommands(commands, store, async () => ({ sampleRate: RATE, frames: 5000 }));
    const [a, b, tab] = [createTrack('audio', 'a'), createTrack('audio', 'b'), createTrack('tab', 'tab')];
    store.project.tracks = [a, b, tab];
    const run = async <R>(id: string, params: unknown): Promise<R> => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const clipsOf = (id: string) => (store.project.tracks.find((t) => t.id === id) as AudioTrack).clips;
    // at 120 a beat is 500 samples
    const id = await run<string>('clip.add', { trackId: a.id, sourceId: 's', startTick: PPQ, offsetSamples: 100, lengthSamples: 2000 });
    return { history, run, a: a.id, b: b.id, tab: tab.id, id, clipsOf };
  }

  it('moves a clip in time and to another track, with undo', async () => {
    const { run, history, id, a, b, tab, clipsOf } = await setUp();
    await run('clip.move', { id, startTick: 0, trackId: b });
    expect(clipsOf(a)).toEqual([]);
    expect(clipsOf(b)).toMatchObject([{ id, startTick: 0 }]);
    history.undo();
    expect(clipsOf(a)).toMatchObject([{ id, startTick: PPQ }]);
    await expect(run('clip.move', { id, startTick: 0, trackId: tab })).rejects.toMatchObject({ code: 'track.invalidKind' });
    await expect(run('clip.move', { id, startTick: -1 })).rejects.toMatchObject({ code: 'clip.invalid' });
    expect(clipsOf(a)).toHaveLength(1);
  });

  it('splits a clip into two that sound like the one before', async () => {
    const { run, id, a, clipsOf } = await setUp();
    Object.assign(clipsOf(a)[0]!, { fadeInSamples: 900, fadeOutSamples: 300 });
    const second = await run<string>('clip.split', { id, atSamples: 750 });
    expect(clipsOf(a)).toMatchObject([
      { id, startTick: PPQ, offsetSamples: 100, lengthSamples: 750, fadeInSamples: 750, fadeOutSamples: 0 },
      { id: second, startTick: PPQ * 2.5, offsetSamples: 850, lengthSamples: 1250, fadeInSamples: 0, fadeOutSamples: 300 },
    ]);
    for (const atSamples of [0, 750, Number.NaN]) {
      await expect(run('clip.split', { id, atSamples })).rejects.toMatchObject({ code: 'clip.invalidSplit' });
    }
  });

  it('trims and fades a clip, but never past its audio', async () => {
    const { run, history, id, a, clipsOf } = await setUp();
    await run('clip.set', { id, startTick: PPQ * 2, offsetSamples: 600, lengthSamples: 4400, fadeInSamples: 100, gainDb: -3 });
    expect(clipsOf(a)[0]).toMatchObject({ startTick: PPQ * 2, offsetSamples: 600, lengthSamples: 4400, fadeInSamples: 100, gainDb: -3 });
    for (const wrong of [
      { lengthSamples: 4401 }, // past the end of the audio
      { offsetSamples: -1 },
      { lengthSamples: 0 },
      { fadeInSamples: 4000, fadeOutSamples: 401 },
      { fadeOutSamples: 1.5 },
      { gainDb: 20 },
    ]) {
      await expect(run('clip.set', { id, ...wrong })).rejects.toMatchObject({ code: 'clip.invalid' });
    }
    history.undo();
    expect(clipsOf(a)[0]).toMatchObject({ startTick: PPQ, offsetSamples: 100, lengthSamples: 2000, fadeInSamples: 0, gainDb: 0 });
  });

  it('puts notes on an instrument track, and refuses them elsewhere or out of range', async () => {
    const { run, a } = await setUp();
    const store = useProjectStore();
    const track = createTrack('instrument', 'Keys');
    store.project.tracks.push(track);
    const id = await run<string>('noteClip.add', {
      trackId: track.id,
      startTick: PPQ,
      notes: [{ tick: 0, durationTicks: PPQ, pitch: 60 }],
    });
    expect((store.project.tracks.at(-1) as InstrumentTrack).clips).toEqual([
      { id, startTick: PPQ, lengthTicks: PPQ, notes: [{ tick: 0, durationTicks: PPQ, pitch: 60, velocity: 100 }] },
    ]);
    await expect(run('noteClip.add', { trackId: a, startTick: 0, notes: [] })).rejects.toMatchObject({ code: 'track.invalidKind' });
    for (const note of [
      { tick: 0, durationTicks: 0, pitch: 60 },
      { tick: 0, durationTicks: 10, pitch: 128 },
    ]) {
      await expect(run('noteClip.add', { trackId: track.id, startTick: 0, notes: [note] })).rejects.toMatchObject({ code: 'clip.invalid' });
    }
  });

  it('copies a clip right behind itself, and removes one', async () => {
    const { run, id, a, clipsOf } = await setUp();
    const copy = await run<string>('clip.copy', { id });
    expect(clipsOf(a)[1]).toMatchObject({ id: copy, startTick: PPQ * 5, offsetSamples: 100, lengthSamples: 2000 });
    await run('clip.remove', { id });
    expect(clipsOf(a).map((c) => c.id)).toEqual([copy]);
    await expect(run('clip.remove', { id })).rejects.toMatchObject({ code: 'clip.notFound' });
  });
});
