import type { Timeline } from '@/project/timeline';
import type { DeepReadonly } from 'vue';
import type { InstrumentTrack } from '@/project/types';

/** A note of a track in the song: when (seconds of the song) and how long. */
export interface SongNote {
  pitch: number;
  velocity: number;
  at: number;
  duration: number;
}

/** The notes of a track that begin from `from` up to `to` (seconds of the song); a clip cuts off what is past its end. */
export function notesIn(track: DeepReadonly<InstrumentTrack>, timeline: Timeline, from = 0, to = Infinity): SongNote[] {
  const seconds = (tick: number) => timeline.ms(tick) / 1000;
  return track.clips.flatMap((clip) => {
    const end = seconds(clip.startTick + clip.lengthTicks);
    return clip.notes.flatMap(({ tick, durationTicks, pitch, velocity }) => {
      const at = seconds(clip.startTick + tick);
      return at >= from && at < to && at < end
        ? [{ pitch, velocity, at, duration: Math.min(seconds(clip.startTick + tick + durationTicks), end) - at }]
        : [];
    });
  });
}

/** Where the last note of a track has ended (seconds). */
export const notesEnd = (track: DeepReadonly<InstrumentTrack>, timeline: Timeline): number =>
  Math.max(0, ...notesIn(track, timeline).map((n) => n.at + n.duration));
