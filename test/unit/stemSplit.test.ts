import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import { CommandRegistry } from '@/commands/registry';
import type { PluginContext } from '@/plugin-api';
import { groupsOf, registerStemSplit, type Part } from '@/plugins/builtin/stem-split/commands';
import { FILES } from '@/plugins/builtin/stem-split/files';
import { createModel } from '@/plugins/builtin/stem-split/model';
import { BINS, FRAMES, piecesIn, RATE, split, STEMS, type Estimate, type Stem } from '@/plugins/builtin/stem-split/split';
import { registerClipCommands } from '@/project/clipCommands';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { TonwerkDb } from '@/shared/storage/db';

const sine = (hz: number, length: number, level = 0.3) =>
  Float32Array.from({ length }, (_, i) => level * Math.sin((2 * Math.PI * hz * i) / RATE));
const mixed = (...sounds: Float32Array[]) => sounds[0]!.map((_, i) => sounds.reduce((sum, sound) => sum + sound[i]!, 0));
/** How far two sounds are apart, in dB below the first. */
function apart(a: Float32Array, b: Float32Array): number {
  let power = 0;
  let error = 0;
  for (let i = 0; i < a.length; i++) {
    power += a[i]! ** 2;
    error += (a[i]! - b[i]!) ** 2;
  }
  return 10 * Math.log10(error / power + 1e-20);
}
/** Stands in for the model: what lies below 1 kHz is the bass, above it the vocals. */
const byPitch: Estimate = async (mix) => {
  const bins = (from: number, to: number) => mix.map((v, i) => (i % BINS >= from && i % BINS < to ? v : 0));
  const none = new Float32Array(2 * FRAMES * BINS);
  return { vocals: bins(93, BINS), drums: none, bass: bins(0, 93), other: none };
};
async function parts(left: Float32Array, right: Float32Array, groups: Stem[][], estimate = byPitch) {
  const pieces: [Float32Array, Float32Array][][] = [];
  for await (const piece of split([left, right], groups, estimate)) {
    pieces.push(piece);
  }
  return {
    pieces: pieces.length,
    of: (g: number, c: 0 | 1) => Float32Array.from(pieces.flatMap((piece) => [...piece[g]![c]])),
  };
}

describe('a sound taken apart', () => {
  it('by pitch and side, over the seams of the pieces', async () => {
    const length = FRAMES * 1024 + 5000; // a little longer than one piece
    const [bass, voice, left] = [sine(110, length), sine(2000, length), sine(3000, length)];
    const out = await parts(mixed(bass, voice, left), mixed(bass, voice), [['vocals'], ['bass']]);
    expect(out.pieces).toBe(piecesIn(length));
    expect(out.pieces).toBe(2);
    expect(out.of(0, 0)).toHaveLength(length);
    expect(apart(mixed(voice, left), out.of(0, 0))).toBeLessThan(-35);
    expect(apart(voice, out.of(0, 1))).toBeLessThan(-35);
    expect(apart(bass, out.of(1, 0))).toBeLessThan(-35);
  });

  it('adds up to the mix again, whatever the model says', async () => {
    const noise = (seed: number) => Float32Array.from({ length: 30_000 }, (_, i) => Math.sin(i * i * seed) * 0.5);
    const [left, right] = [noise(0.37), noise(0.11)];
    const odd: Estimate = async (mix) => ({
      vocals: mix.map((v, i) => (i % 7) * v),
      drums: mix.map((_, i) => i % 3),
      bass: new Float32Array(mix.length),
      other: mix,
    });
    const out = await parts(left, right, [['vocals'], ['drums', 'bass', 'other']], odd);
    expect(apart(left, mixed(out.of(0, 0), out.of(1, 0)))).toBeLessThan(-100);
    expect(apart(right, mixed(out.of(0, 1), out.of(1, 1)))).toBeLessThan(-100);
  });
});

it('keeps together what was not asked for', () => {
  expect(groupsOf({})).toEqual(STEMS.map((stem) => [stem]));
  expect(groupsOf({ stems: ['vocals'] })).toEqual([['vocals'], ['drums', 'bass', 'other']]);
  expect(groupsOf({ stems: ['bass', 'drums'], rest: false })).toEqual([['drums'], ['bass']]);
});

describe('the model', () => {
  const kept = new Map<string, Response>();
  beforeEach(() => {
    kept.clear();
    const cache = {
      match: async (url: string) => kept.get(url)?.clone(),
      put: async (url: string, response: Response) => void kept.set(url, response),
    };
    vi.stubGlobal('caches', { open: async () => cache, delete: async () => kept.clear() });
    return () => vi.unstubAllGlobals();
  });

  it('is looked for without asking anybody, and refused when it is another file', async () => {
    const fetched = vi.fn(async () => new Response('something else'));
    vi.stubGlobal('fetch', fetched);
    const model = createModel();
    expect(await model.look()).toBe(false);
    expect(fetched).not.toHaveBeenCalled();
    await expect(model.get()).rejects.toMatchObject({ code: 'stem-split.notFetched' });
    expect([model.there.value, model.loading.value, kept.size]).toEqual([false, undefined, 0]);
  });

  it('is there once all its files are, and can be deleted', async () => {
    const model = createModel();
    for (const { url } of Object.values(FILES)) {
      kept.set(url, new Response('x'));
    }
    expect(await model.look()).toBe(true);
    await model.remove();
    expect(model.there.value).toBe(false);
  });
});

describe('a recording of the song taken apart', () => {
  beforeEach(() => setActivePinia(createPinia()));
  let dbNumber = 0;
  async function setup(there = true) {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    // the recording at 48 kHz, its parts at the rate of the model
    const info = async (id: string) => ({
      id,
      channels: 1,
      ...(id === 'take' ? { sampleRate: 48_000, frames: 96_000 } : { sampleRate: RATE, frames: 44_100 }),
    });
    const last = { get: async () => undefined, set: async () => {} };
    const repo = createProjectRepo(new TonwerkDb(`test-stems-${dbNumber++}`));
    registerProjectCommands(
      commands,
      store,
      history,
      createProjectSession(store, history, repo, last, async () => () => {}),
    );
    registerClipCommands(commands, store, info);
    const read = vi.fn(async () => [new Float32Array(44_100)]);
    const audio = {
      store: { info, read, atRate: async (id: string) => ({ ...(await info(id)), id: `${id}@44100`, originalRate: 48_000 }) },
    };
    const ctx = {
      commands,
      project: { get: () => store.project },
      i18n: { t: (key: string) => key.split('.').at(-1)! },
      services: { get: () => audio },
    } as unknown as PluginContext;
    const takeApart = vi.fn(async (_channels: unknown, groups: Stem[][]) => groups.map((group) => group.join('-')));
    registerStemSplit(ctx, { progress: shallowRef(), split: takeApart, stop: () => {} }, { look: async () => there });
    const run = async <R>(id: string, params?: unknown) => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const trackId = await run<string>('track.add', { kind: 'audio', name: 'Song' });
    await run('track.set', { id: trackId, volumeDb: -6 });
    const add = (startTick: number) =>
      run<string>('clip.add', { trackId, sourceId: 'take', startTick, offsetSamples: 24_000, lengthSamples: 48_000 });
    const clipId = await add(960);
    await run('clip.set', { id: clipId, gainDb: -3, fadeInSamples: 480 });
    return { store, history, commands, run, add, read, takeApart, clipId };
  }

  it('gives each its own track at the same place, as loud, and mutes the recording – in one undo step', async () => {
    const { store, history, run, read, clipId } = await setup();
    const done = await run<Part[]>('stem-split.split', { clipId, stems: ['vocals'] });
    expect(read).toHaveBeenCalledWith('take@44100', 22_050, 44_100);
    expect(done.map(({ stems }) => stems)).toEqual([['vocals'], ['drums', 'bass', 'other']]);
    const { tracks } = store.project;
    expect(tracks.map(({ name, mute, volumeDb }) => [name, !!mute, volumeDb])).toEqual([
      ['Song', true, -6],
      ['Song – vocals', false, -6],
      ['Song – music', false, -6],
    ]);
    expect(tracks[1]).toMatchObject({
      id: done[0]!.trackId,
      clips: [{ id: done[0]!.clipId, sourceId: 'vocals', startTick: 960, lengthSamples: 44_100, gainDb: -3, fadeInSamples: 441 }],
    });
    await history.undo();
    expect(store.project.tracks.map(({ name, mute }) => [name, !!mute])).toEqual([['Song', false]]);
  });

  it('lets the tempo follow a recording that is alone in the song, before the tracks are made', async () => {
    const { store, run, add, clipId, commands } = await setup();
    const followed = vi.fn(async ({ id }: { id: string }) => void (await run('clip.move', { id, startTick: 1920 })));
    commands.register({ id: 'audio-tools.smartTempo', title: 'x', run: followed });
    await run('stem-split.split', { clipId, stems: ['vocals', 'drums'] });
    expect(followed).toHaveBeenCalledTimes(1);
    const starts = store.project.tracks.map((t) => (t.kind === 'audio' ? [t.name, t.clips[0]!.startTick] : []));
    expect(starts).toEqual(['Song', 'Song – vocals', 'Song – drums', 'Song – rest'].map((name) => [name, 1920]));
    await add(96_000);
    await run('stem-split.split', { clipId });
    expect(followed).toHaveBeenCalledTimes(1);
  });

  it('mutes no other clip of the track', async () => {
    const { store, run, add, clipId } = await setup();
    const other = await add(96_000);
    await run('stem-split.split', { clipId });
    const clipsOf = (muted: boolean) =>
      store.project.tracks.filter((t) => !!t.mute === muted).flatMap((t) => (t.kind === 'audio' ? t.clips.map((c) => c.id) : []));
    expect(clipsOf(true)).toEqual([clipId]);
    expect(clipsOf(false)).toContain(other);
    expect(clipsOf(false)).toHaveLength(5);
  });

  it('says what is missing, and leaves the song alone', async () => {
    const without = await setup(false);
    await expect(without.run('stem-split.split', { clipId: without.clipId })).rejects.toMatchObject({ code: 'stem-split.noModel' });
    await expect(without.run('stem-split.split', { clipId: 'x' })).rejects.toMatchObject({ code: 'clip.notFound' });
    await expect(without.run('stem-split.split', { clipId: without.clipId, stems: ['flute'] })).rejects.toMatchObject({
      code: 'stem-split.invalid',
    });
    expect(without.takeApart).not.toHaveBeenCalled();
    expect(without.store.project.tracks).toHaveLength(1);
  });
});
