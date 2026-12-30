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
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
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

  it('replaces the notes of a note clip, and moves, copies and removes note clips', async () => {
    const { run } = await setUp();
    const store = useProjectStore();
    const [keys, more] = [createTrack('instrument', 'Keys'), createTrack('instrument', 'More')];
    store.project.tracks.push(keys, more);
    const id = await run<string>('noteClip.add', { trackId: keys.id, startTick: 0, notes: [{ tick: 0, durationTicks: PPQ, pitch: 60 }] });
    await run('noteClip.setNotes', { id, notes: [{ tick: PPQ * 3, durationTicks: PPQ * 2, pitch: 62, velocity: 50 }] });
    const clipOf = (track: number) => (store.project.tracks.at(track) as InstrumentTrack).clips;
    expect(clipOf(-2)[0]).toMatchObject({ lengthTicks: PPQ * 5, notes: [{ tick: PPQ * 3, pitch: 62, velocity: 50 }] });
    await expect(run('noteClip.setNotes', { id, notes: [{ tick: 0, durationTicks: 1, pitch: 200 }] })).rejects.toMatchObject({
      code: 'clip.invalid',
    });

    const copy = await run<string>('clip.copy', { id });
    expect(clipOf(-2)[1]).toMatchObject({ id: copy, startTick: PPQ * 5 });
    clipOf(-2)[1]!.notes[0]!.pitch = 70; // a copy has notes of its own
    expect(clipOf(-2)[0]!.notes[0]!.pitch).toBe(62);
    await run('clip.move', { id, startTick: PPQ, trackId: more.id });
    expect(clipOf(-1).map((c) => [c.id, c.startTick])).toEqual([[id, PPQ]]);
    await expect(run('clip.move', { id, startTick: 0, trackId: store.project.tracks[0]!.id })).rejects.toMatchObject({
      code: 'track.invalidKind',
    });
    await run('clip.remove', { id });
    expect(clipOf(-1)).toEqual([]);
  });

  it('words go with the notes of their clip; those of the rest of the song stay', async () => {
    const { run, history } = await setUp();
    const store = useProjectStore();
    store.project.tracks.push(createTrack('instrument', 'Voice'));
    const track = () => store.project.tracks.at(-1) as InstrumentTrack;
    track().lyrics = [
      { tick: 0, text: 'before ' },
      { tick: PPQ, text: 'old ' },
      { tick: PPQ * 2, text: 'after ' },
    ];
    const notes = [{ tick: 0, durationTicks: PPQ, pitch: 60, velocity: 100 }];
    const id = await run<string>('noteClip.add', { trackId: track().id, startTick: PPQ, notes });
    await run('noteClip.setNotes', { id, notes });
    expect(track().lyrics!.map((l) => l.text)).toEqual(['before ', 'old ', 'after ']);
    await run('noteClip.setNotes', { id, notes, lyrics: [{ tick: 0, text: 'new ', line: true }] });
    expect(track().lyrics!.map((l) => [l.tick, l.text])).toEqual([
      [0, 'before '],
      [PPQ, 'new '],
      [PPQ * 2, 'after '],
    ]);
    history.undo();
    expect(track().lyrics![1]!.text).toBe('old ');
    await expect(run('noteClip.setNotes', { id, notes, lyrics: [{ tick: -1, text: 'x' }] })).rejects.toMatchObject({
      code: 'clip.invalid',
    });
  });

  it('lays an instrument track out anew, with undo', async () => {
    const { run, history, a } = await setUp();
    const store = useProjectStore();
    store.project.tracks.push(createTrack('instrument', 'Keys'));
    const trackId = store.project.tracks.at(-1)!.id;
    const clips = () => (store.project.tracks.at(-1) as InstrumentTrack).clips;
    const notes = [{ tick: 0, durationTicks: PPQ, pitch: 60, velocity: 100 }];
    const id = await run<string>('noteClip.add', { trackId, startTick: 0, notes });
    const given = [
      { id, name: 'A', startTick: PPQ, notes },
      { id, startTick: PPQ * 2, lengthTicks: PPQ * 2, notes },
      { id: 'not mine', startTick: PPQ * 4, notes },
    ];
    const ids = await run<string[]>('noteClip.setAll', { trackId, clips: given });
    expect(clips()).toMatchObject([{ id, name: 'A', startTick: PPQ, lengthTicks: PPQ }, { startTick: PPQ * 2 }, { startTick: PPQ * 4 }]);
    expect(new Set(ids).size).toBe(3);
    expect(ids).not.toContain('not mine');
    history.undo();
    expect(clips()).toMatchObject([{ id, startTick: 0 }]);
    await expect(run('noteClip.setAll', { trackId, clips: [{ startTick: -1, notes }] })).rejects.toMatchObject({ code: 'clip.invalid' });
    await expect(run('noteClip.setAll', { trackId: a, clips: [] })).rejects.toMatchObject({ code: 'track.invalidKind' });
    expect(clips()).toHaveLength(1);
  });

  it('adds takes from passes, plays the last, chooses another and removes them', async () => {
    const { run } = await setUp();
    const store = useProjectStore();
    const trackId = await run<string>('takes.add', {
      name: 'Guitar',
      sourceId: 'rec',
      startTick: PPQ * 4,
      passes: [
        { offsetSamples: 100, lengthSamples: 2000 },
        { offsetSamples: 2100, lengthSamples: 2000 },
      ],
    });
    const track = () => store.project.tracks.find((t) => t.id === trackId) as AudioTrack;
    expect(track().takes!.map((t) => t.name)).toEqual(['Take 1', 'Take 2']);
    expect(track().clips).toMatchObject([{ offsetSamples: 2100, startTick: PPQ * 4 }]);
    const [first, second] = track().takes!;
    await run('takes.choose', { trackId, takeId: first!.id });
    expect(track().clips).toMatchObject([{ offsetSamples: 100 }]);
    expect(track().activeTake).toBe(first!.id);
    await run('takes.remove', { trackId, takeId: first!.id });
    expect(track().clips).toMatchObject([{ offsetSamples: 2100 }]);
    await run('takes.remove', { trackId, takeId: second!.id });
    expect([track().clips, track().takes]).toEqual([[], []]);
  });

  it('puts parts of takes together, crossfaded, and back to one take', async () => {
    const { run, history } = await setUp();
    const store = useProjectStore();
    const trackId = await run<string>('takes.add', {
      sourceId: 'rec',
      startTick: 0,
      passes: [
        { offsetSamples: 0, lengthSamples: 2000 },
        { offsetSamples: 2000, lengthSamples: 2000 },
      ],
    });
    const track = () => store.project.tracks.find((t) => t.id === trackId) as AudioTrack;
    const [first, second] = track().takes!;
    // the second plays; the second beat (500 to 1000 samples) from the first
    await run('takes.comp', { trackId, takeId: first!.id, startTick: PPQ, endTick: PPQ * 2 });
    expect(track().activeTake).toBeUndefined();
    expect(track().comp!.map((p) => p.takeId)).toEqual([second!.id, first!.id, second!.id]);
    expect(track().clips).toMatchObject([
      { offsetSamples: 2000, lengthSamples: 510, fadeOutSamples: 20 },
      { offsetSamples: 490, lengthSamples: 520, fadeInSamples: 20, fadeOutSamples: 20 },
      { offsetSamples: 2990, lengthSamples: 1010, fadeInSamples: 20 },
    ]);
    await run('takes.fade', { trackId, fadeMs: 100 });
    expect(track().clips[0]).toMatchObject({ lengthSamples: 550, fadeOutSamples: 100 });
    await expect(run('takes.comp', { trackId, takeId: 'x', startTick: 0, endTick: PPQ })).rejects.toMatchObject({ code: 'take.notFound' });
    await run('takes.remove', { trackId, takeId: first!.id });
    expect(track().comp).toEqual([{ takeId: second!.id, startTick: 0, endTick: PPQ * 4 }]);
    history.undo();
    expect(track().comp).toHaveLength(3);
    await run('takes.choose', { trackId, takeId: first!.id });
    expect([track().comp, track().clips.length]).toEqual([undefined, 1]);
  });

  it('punches a recording into a track, crossfaded with what plays around it', async () => {
    const { run, history, a, clipsOf } = await setUp();
    const sorted = () => [...clipsOf(a)].sort((x, y) => x.startTick - y.startTick);
    // the clip of the set-up plays from beat 1 for 2000 samples (four beats); beats 2 and 3 are played again
    await run('clip.punch', { trackId: a, sourceId: 'rec', startTick: PPQ * 2, endTick: PPQ * 3, offsetSamples: 1000 });
    expect(sorted()).toMatchObject([
      { offsetSamples: 100, lengthSamples: 505, fadeOutSamples: 10 },
      { sourceId: 'rec', offsetSamples: 995, lengthSamples: 510, fadeInSamples: 10, fadeOutSamples: 10 },
      { offsetSamples: 1095, lengthSamples: 1005, fadeInSamples: 10 },
    ]);
    history.undo();
    expect(clipsOf(a)).toHaveLength(1);
    await expect(run('clip.punch', { trackId: a, sourceId: 'rec', startTick: PPQ, endTick: PPQ, offsetSamples: 0 })).rejects.toMatchObject({
      code: 'clip.invalid',
    });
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
