import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { registerFollowTempo } from '@/player/followTempo';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { createTrack } from '@/project/schema';
import type { AudioTrack } from '@/project/types';

describe('recordings follow the tempo', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('stretches each clip to the beats it covered, keeps one that keeps its speed, and is one undo', async () => {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const RATE = 1000;
    const sources = new Map<string, Float32Array>([['rec', Float32Array.from({ length: 2000 }, (_, i) => Math.sin(i / 5))]]);
    let n = 0;
    registerFollowTempo(commands, store, {
      info: async (id) => ({ id, sampleRate: RATE, channels: 1, frames: sources.get(id)!.length }),
      read: async (id, start, count) => [sources.get(id)!.slice(start, start + count)],
      create: async () => {
        const id = `new-${++n}`;
        let data = new Float32Array(0);
        return {
          id,
          write: ([c]) => void (data = Float32Array.from(c!)),
          written: async () => {},
          finish: async () => (sources.set(id, data), { id, sampleRate: RATE, channels: 1, frames: data.length }),
          discard: async () => {},
        };
      },
    });
    const track = createTrack('audio', 'a') as AudioTrack;
    // a bar at 120 BPM: 2000 samples, 2 s – at 60 BPM the same four beats last twice as long
    const clip = {
      id: 'c',
      sourceId: 'rec',
      startTick: 0,
      offsetSamples: 0,
      lengthSamples: 2000,
      gainDb: -3,
      fadeInSamples: 10,
      fadeOutSamples: 20,
    };
    track.clips.push(clip, { ...clip, id: 'fixed', fixedTempo: true });
    store.project.tracks = [track];
    store.project.followFrom = [{ tick: 0, bpm: 120 }];
    store.project.tempoMap = [{ tick: 0, bpm: 60 }];
    const result = await commands.execute<number>('audio.followTempo');
    expect(result).toMatchObject({ ok: true, value: 1 });
    const [moved, kept] = (store.project.tracks[0] as AudioTrack).clips;
    expect(moved).toMatchObject({
      id: 'c',
      sourceId: 'new-1',
      offsetSamples: 0,
      lengthSamples: 4000,
      gainDb: -3,
      fadeInSamples: 20,
      fadeOutSamples: 40,
    });
    expect(kept).toMatchObject({ sourceId: 'rec', lengthSamples: 2000 });
    expect(store.project.followFrom).toBeUndefined();
    history.undo();
    expect((store.project.tracks[0] as AudioTrack).clips[0]!.sourceId).toBe('rec');
    expect(store.project.followFrom).toEqual([{ tick: 0, bpm: 120 }]);
  });
});
