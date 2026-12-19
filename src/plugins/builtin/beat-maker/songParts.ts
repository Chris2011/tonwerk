import { timelineOf, type PluginContext } from '@/plugin-api';
import { partsOf, type Part } from './song';

/** How long a beat goes on in a song that has nothing else yet (bars): enough to record to. */
const ALONE_BARS = 16;

/** The parts of the open song, as far as its tracks and sections reach. */
export async function songParts(ctx: PluginContext): Promise<Part[]> {
  const project = ctx.project.get();
  const timeline = timelineOf(project);
  const store = ctx.services.get('audio').store;
  const ends = await Promise.all(
    project.tracks.flatMap((track): (number | Promise<number>)[] =>
      track.kind === 'audio'
        ? track.clips.map(async (c): Promise<number> => {
            // a recording that is not on this device does not stop the beat
            const rate = await store.info(c.sourceId).then(
              (info) => info.sampleRate,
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
  const bars = timeline.bar(Math.max(0, end - project.ppq / 4)) + 1;
  return partsOf(project.sections, timeline.barStart(bars), timeline);
}
