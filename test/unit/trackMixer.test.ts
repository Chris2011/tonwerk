import { describe, expect, it } from 'vitest';
import type { PluginStorage } from '@/plugin-api';
import { createTrackMixer, DEFAULT_TRACK } from '@/plugins/builtin/tab-player/trackMixer';

function memoryStorage(): PluginStorage {
  const data = new Map<string, unknown>();
  return {
    get: async <T>(key: string, fallback: T) => (data.has(key) ? (structuredClone(data.get(key)) as T) : fallback),
    set: async (key, value) => void data.set(key, structuredClone(value)),
    delete: async (key) => void data.delete(key),
    keys: async () => [...data.keys()],
  };
}

describe('track mixer', () => {
  it('keeps each song’s track settings, and new tracks get the defaults', async () => {
    const storage = memoryStorage();
    const mixer = createTrackMixer(storage);
    expect(await mixer.load('song', 2)).toEqual([DEFAULT_TRACK, DEFAULT_TRACK]);
    await mixer.set('song', 1, { muted: true, volume: 0.5 });
    await mixer.set('song', 0, { solo: true });

    const again = createTrackMixer(storage);
    const tracks = await again.load('song', 3);
    expect(tracks).toEqual([{ ...DEFAULT_TRACK, solo: true }, { ...DEFAULT_TRACK, muted: true, volume: 0.5 }, DEFAULT_TRACK]);
    expect(await again.load('other', 1)).toEqual([DEFAULT_TRACK]);
  });

  it('keeps one track visible, keeps the volume in 0–1 and refuses unknown tracks', async () => {
    const mixer = createTrackMixer(memoryStorage());
    await mixer.load('song', 2);
    await mixer.set('song', 0, { hidden: true });
    await expect(mixer.set('song', 1, { hidden: true })).rejects.toMatchObject({ code: 'tab-player.lastTrack' });
    expect(mixer.tracks('song')?.[1]?.hidden).toBe(false);

    await mixer.set('song', 1, { volume: 3 });
    expect(mixer.tracks('song')?.[1]?.volume).toBe(1);
    await expect(mixer.set('song', 5, { muted: true })).rejects.toMatchObject({ code: 'tab-player.noTrack' });
  });
});
