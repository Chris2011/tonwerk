import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createAudioStore } from '@/audio/store/audioStore';
import { CommandRegistry } from '@/commands/registry';
import { registerFollowTempo } from '@/player/followTempo';
import type { PluginContext } from '@/plugin-api';
import { loopsPlugin } from '@/plugins/builtin/loops';
import { fitted, madeFrom, madeId } from '@/plugins/builtin/loops/recorded';
import { registerClipCommands } from '@/project/clipCommands';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import type { AudioTrack } from '@/project/types';
import { Emitter } from '@/shared/events';
import { TonwerkDb } from '@/shared/storage/db';
import { theory } from '@/theory/startTheory';

const BAR = 3840;
const RATE = 8000;
const sine = (hz: number, frames: number) => Float32Array.from({ length: frames }, (_, i) => Math.sin((2 * Math.PI * hz * i) / RATE) / 2);
/** The frequency, from the zero crossings in the middle. */
const hzOf = (audio: Float32Array) => {
  const part = audio.subarray(Math.round(audio.length * 0.2), Math.round(audio.length * 0.8));
  const crossings = part.reduce((n, v, i) => n + Number(i > 0 && part[i - 1]! < 0 !== v < 0), 0);
  return (crossings / 2 / part.length) * RATE;
};

/** Audio files in memory. */
function memory() {
  const files = new Map<string, Uint8Array<ArrayBuffer>>();
  return {
    available: async () => true,
    async open(name: string) {
      files.set(name, new Uint8Array(0));
      return {
        async write(data: ArrayBuffer, at?: number) {
          const old = files.get(name)!;
          const start = at ?? old.length;
          const next = new Uint8Array(Math.max(old.length, start + data.byteLength));
          next.set(old);
          next.set(new Uint8Array(data), start);
          files.set(name, next);
        },
        close: async () => {},
      };
    },
    read: async (name: string) => (files.has(name) ? new File([files.get(name)!], name) : undefined),
    list: async () => [],
    remove: async (name: string) => void files.delete(name),
  };
}

it('a recording made from a loop says so by its id', () => {
  const id = crypto.randomUUID();
  expect(madeFrom(madeId(id, 96_000, -5))).toEqual({ loopId: id, frames: 96_000, semitones: -5 });
  expect(madeFrom(id)).toBeUndefined();
  // an archive takes only plain, short names
  expect(madeId(id, 9_999_999, -5)).toMatch(/^[\w-]{1,80}$/);
});

it('audio gets another length and key at once', () => {
  const out = fitted(sine(220, RATE), 1.5 * RATE, 12, RATE);
  expect(out).toHaveLength(1.5 * RATE);
  expect(hzOf(out)).toBeGreaterThan(435);
  expect(hzOf(out)).toBeLessThan(445);
});

let dbs = 0;
describe('recordings as loops', () => {
  beforeEach(() => setActivePinia(createPinia()));

  /** A song at 120 BPM in C with a take of 220 Hz, `beats` long. */
  async function setup(beats = 4.2) {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const audio = createAudioStore(memory());
    const repo = createProjectRepo(new TonwerkDb(`loop-recordings-${++dbs}`));
    const last = { get: async () => undefined, set: async () => {} };
    registerProjectCommands(
      commands,
      store,
      history,
      createProjectSession(store, history, repo, last, async () => () => {}),
    );
    registerClipCommands(commands, store, audio.info);
    registerFollowTempo(commands, store, audio);
    const services: Record<string, unknown> = { theory, audio: { store: audio, song: { changed: new Emitter<void>() }, engine: {} } };
    const kept = new Map<string, string>();
    const nothing = () => {};
    void loopsPlugin.activate({
      commands,
      project: { get: () => store.project },
      i18n: { t: (key: string) => key, registerMessages: nothing },
      ui: { registerRoute: nothing, toast: nothing },
      glossary: { registerTerm: nothing },
      services: { get: (id: string) => services[id] },
      storage: {
        get: async (key: string, fallback: unknown) => JSON.parse(kept.get(key) ?? JSON.stringify(fallback)),
        set: async (key: string, value: unknown) => void kept.set(key, JSON.stringify(value)),
      },
    } as unknown as PluginContext);
    const run = async <R>(id: string, params?: unknown) => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const writer = await audio.create({ sampleRate: RATE, channels: 1 });
    writer.write([sine(220, Math.round((beats * RATE) / 2))]);
    const source = await writer.finish();
    const take = await run<string>('track.add', { kind: 'audio', name: 'Riff' });
    const clipId = await run<string>('clip.add', { trackId: take, sourceId: source.id, startTick: 0, lengthSamples: source.frames });
    const clipsOf = (id: string) =>
      [...(store.project.tracks.find((t) => t.id === id) as AudioTrack).clips].sort((a, b) => a.startTick - b.startTick);
    const heard = async (id: string, n = 0) => {
      const clip = clipsOf(id)[n]!;
      return hzOf((await audio.read(clip.sourceId, clip.offsetSamples, clip.lengthSamples))[0]!);
    };
    return { store, history, audio, run, clipId, clipsOf, heard };
  }

  it('cut to whole beats, over and over in the tempo, the last one shorter', async () => {
    const { run, audio, clipId, clipsOf, store, history } = await setup();
    const id = await run<string>('loops.keep', { clipId });
    expect((await run<object[]>('loops.list'))[0]).toEqual({ id, name: 'Riff', own: true, inKey: true });
    const track = await run<string>('loops.add', { id, startTick: BAR, endTick: 3.5 * BAR });
    expect(clipsOf(track).map((c) => [c.startTick / BAR, c.lengthSamples / RATE])).toEqual([
      [1, 2],
      [2, 2],
      [3, 1],
    ]);
    // as it was played: the same audio, with soft edges
    const [samples] = await audio.read(clipsOf(track)[0]!.sourceId, 0, 2 * RATE);
    expect(samples![0]).toBe(0);
    expect(samples![5005]).toBeCloseTo(sine(220, 5006)[5005]!, 5);
    history.undo();
    expect(store.project.tracks).toHaveLength(1);
  });

  it('stretched to another tempo, its pitch kept, and moved to another key', async () => {
    const { run, clipId, clipsOf, heard } = await setup();
    const id = await run<string>('loops.keep', { clipId });
    await run('project.setTempo', { bpm: 80 });
    await run('project.setKey', { tonic: 2, mode: 'major' });
    const track = await run<string>('loops.add', { id, startTick: 0, endTick: 2 * BAR });
    expect(clipsOf(track).map((c) => c.lengthSamples / RATE)).toEqual([3, 3]);
    expect(Math.abs((await heard(track)) - 220 * 2 ** (2 / 12))).toBeLessThan(3);

    // the key changes again, then it is told to be a beat: what plays in the song goes along
    await run('project.setKey', { tonic: 9, mode: 'major' });
    await run('loops.follow');
    expect(Math.abs((await heard(track)) - 220 * 2 ** (-3 / 12))).toBeLessThan(3);
    await run('loops.setInKey', { id, inKey: false });
    await run('loops.follow');
    expect(Math.abs((await heard(track, 1)) - 220)).toBeLessThan(3);
    expect(clipsOf(track).map((c) => c.startTick / BAR)).toEqual([0, 1]);
  });

  it('added once more it gives way to itself, not to what somebody put there', async () => {
    const { run, clipId, clipsOf, store } = await setup();
    const id = await run<string>('loops.keep', { clipId });
    const track = await run<string>('loops.add', { id, startTick: 0, endTick: 4 * BAR });
    expect(await run('loops.add', { id, startTick: 0.5 * BAR, endTick: 2.5 * BAR })).toBe(track);
    expect(clipsOf(track).map((c) => [c.startTick / BAR, c.lengthSamples / RATE])).toEqual([
      [0, 1],
      [0.5, 2],
      [1.5, 2],
      [2.5, 1],
      [3, 2],
    ]);
    const { sourceId } = store.project.tracks[0]!.kind === 'audio' ? store.project.tracks[0]!.clips[0]! : { sourceId: '' };
    await run('clip.add', { trackId: track, sourceId, startTick: 4 * BAR, lengthSamples: RATE });
    expect(await run('loops.add', { id, startTick: 4 * BAR, endTick: 5 * BAR })).not.toBe(track);
  });

  it('an empty song takes its tempo, and recordings after that follow from there', async () => {
    const { run, clipId, clipsOf, store } = await setup();
    const id = await run<string>('loops.keep', { clipId });
    await run('project.new', {});
    await run('project.setTempo', { bpm: 70 });
    const track = await run<string>('loops.add', { id, endTick: BAR });
    expect(store.project.tempoMap[0]!.bpm).toBe(120);
    expect(store.project.followFrom).toBeUndefined();
    expect(await run('audio.followTempo')).toBe(0);
    expect(clipsOf(track)[0]!.lengthSamples).toBe(2 * RATE);
  });

  it('is a phrase, not a song', async () => {
    const { run, clipId } = await setup(70);
    await expect(run('loops.keep', { clipId })).rejects.toMatchObject({ code: 'loops.tooLong' });
  });
});
