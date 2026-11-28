import { shallowReactive } from 'vue';
import { AppError, type PluginStorage } from '@/plugin-api';

/** How one track of a song is shown and heard. */
export interface TrackState {
  hidden: boolean;
  muted: boolean;
  solo: boolean;
  /** 0–1, 1 = as the file has it. */
  volume: number;
}

export const DEFAULT_TRACK: TrackState = { hidden: false, muted: false, solo: false, volume: 1 };
const keyOf = (song: string) => `tracks:${song}`;

/** The track settings of each song, kept in the plugin's storage under `tracks:<song id>`. Changed only by command. */
export function createTrackMixer(storage: PluginStorage) {
  const songs = shallowReactive(new Map<string, readonly TrackState[]>());

  return {
    /** The tracks of a loaded song (reactive), or undefined. */
    tracks: (song: string) => songs.get(song),
    /** Loads a song's settings for `count` tracks; tracks without stored settings get the defaults. */
    async load(song: string, count: number): Promise<readonly TrackState[]> {
      const stored = await storage.get<Partial<TrackState>[]>(keyOf(song), []);
      const tracks = Array.from({ length: count }, (_, i) => ({ ...DEFAULT_TRACK, ...stored[i] }));
      songs.set(song, tracks);
      return tracks;
    },
    async set(song: string, index: number, change: Partial<TrackState>): Promise<void> {
      const tracks = songs.get(song);
      if (!tracks?.[index]) {
        throw new AppError('tab-player.noTrack', `No track ${index} in song "${song}"`, { index });
      }
      const volume = change.volume === undefined ? {} : { volume: Math.min(1, Math.max(0, change.volume)) };
      const next = tracks.map((track, i) => (i === index ? { ...track, ...change, ...volume } : track));
      if (next.every((track) => track.hidden)) {
        throw new AppError('tab-player.lastTrack', 'One track must stay visible');
      }
      songs.set(song, next);
      await storage.set(keyOf(song), next);
    },
  };
}

export type TrackMixer = ReturnType<typeof createTrackMixer>;
