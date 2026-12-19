import type { DeepReadonly } from 'vue';
import { timelineOf } from './timeline';
import type { Project } from './types';

/** How long a song is that has nothing else than one thing to repeat yet (bars): enough to record to. */
const ALONE_BARS = 16;

/**
 * The tick a song ends at, in whole bars: as far as its tracks and sections reach – with at most one track that plays
 * and no sections 16 bars at least. `info`: an audio source's rate (`audio.store`).
 */
export async function songEnd(
  project: DeepReadonly<Project>,
  info: (sourceId: string) => Promise<{ sampleRate: number }>,
): Promise<number> {
  const timeline = timelineOf(project);
  const ends = await Promise.all(
    project.tracks.flatMap((track): (number | Promise<number>)[] =>
      track.kind === 'audio'
        ? track.clips.map(async (c): Promise<number> => {
            // a recording that is not on this device does not shorten the song
            const rate = await info(c.sourceId).then(
              ({ sampleRate }) => sampleRate,
              () => 48_000,
            );
            return timeline.tick(timeline.ms(c.startTick) + (c.lengthSamples / rate) * 1000);
          })
        : track.kind === 'instrument'
          ? track.clips.map((c) => c.startTick + c.lengthTicks)
          : [],
    ),
  );
  const others =
    project.sections.length || project.tracks.filter((t) => (t.kind === 'audio' || t.kind === 'instrument') && t.clips.length).length > 1;
  const end = Math.max(others ? 1 : timeline.barStart(ALONE_BARS), ...ends, ...project.sections.map((s) => s.endTick));
  // whole bars; a recording that runs a moment over its last bar does not add one
  return timeline.barStart(timeline.bar(Math.max(0, end - project.ppq / 4)) + 1);
}
