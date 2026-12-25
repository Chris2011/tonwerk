import type { Timeline } from '@/project/timeline';
import type { DeepReadonly } from 'vue';
import type { InstrumentTrack, Note } from '@/project/types';
import type { NoteToPlay } from '@/instruments/instruments';
import { phrased } from './phrasing';

/** A note of a track in the song: when (seconds of the song) and how long. */
export interface SongNote {
  pitch: number;
  velocity: number;
  at: number;
  duration: number;
  how?: NoteToPlay['how'];
}

/**
 * The notes of a track that begin from `from` up to `to` (seconds of the song); a clip cuts off what is past its end.
 * Each lasts and begins as its articulation says. `change`: what the note effects of the track make of the notes of a clip, in ticks of the song.
 */
export function notesIn(
  track: DeepReadonly<InstrumentTrack>,
  timeline: Timeline,
  from = 0,
  to = Infinity,
  change: (notes: readonly Note[]) => Note[] = (notes) => [...notes],
): SongNote[] {
  const seconds = (tick: number) => timeline.ms(tick) / 1000;
  return track.clips.flatMap(({ startTick, lengthTicks, notes }) => {
    const end = startTick + lengthTicks;
    // nothing of it sounds here: not even looked at
    if (seconds(end) < from || seconds(startTick) >= to) {
      return [];
    }
    const played = notes.flatMap((n) => {
      const tick = startTick + n.tick;
      return tick < end ? [{ ...n, tick, durationTicks: Math.min(n.durationTicks, end - tick) }] : [];
    });
    return phrased(change(played)).flatMap(({ tick, durationTicks, pitch, velocity, how }) => {
      const at = seconds(tick);
      return at >= from && at < to && tick < end
        ? [{ pitch, velocity, at, duration: seconds(Math.min(tick + durationTicks, end)) - at, ...(how && { how }) }]
        : [];
    });
  });
}
