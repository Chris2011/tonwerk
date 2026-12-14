import type { AudioStore } from '@/audio/store/audioStore';
import { stretch } from '@/audio/stretch';
import type { CommandRegistry } from '@/commands/registry';
import type { Disposable } from '@/shared/events';
import type { ProjectStore } from '@/project/projectStore';
import { timelineOf } from '@/project/timeline';

/** A clip is stretched when its length is off by more than this share (rounding is no reason). */
const OFF = 0.0005;

/**
 * Recordings follow a new tempo: each clip stretched (WSOLA) so that it covers the same beats as before, its pitch kept.
 * The stretched audio is a recording of its own in the clip's place; the clip keeps its id, gain and fades.
 */
export function registerFollowTempo(
  commands: CommandRegistry,
  store: ProjectStore,
  audio: Pick<AudioStore, 'read' | 'info' | 'create'>,
): Disposable[] {
  return [
    commands.register({
      id: 'audio.followTempo',
      title: 'commands.followTempo',
      palette: false,
      undoable: true,
      description:
        'Lets the recordings follow the tempo changes since they were made: each clip stretched to the beats it covered, its pitch kept. Clips with `fixedTempo` keep their speed. Returns how many were stretched.',
      run: async () => {
        const from = store.project.followFrom;
        if (!from) {
          return 0;
        }
        const before = timelineOf({ ...store.project, tempoMap: from });
        const now = timelineOf(store.project);
        let stretched = 0;
        for (const track of store.project.tracks) {
          if (track.kind !== 'audio') {
            continue;
          }
          for (const clip of track.clips) {
            if (clip.fixedTempo) {
              continue;
            }
            const { sampleRate: rate } = await audio.info(clip.sourceId);
            // the beats it covered, and how long they last now
            const start = before.ms(clip.startTick);
            const ticks = before.tick(start + (clip.lengthSamples / rate) * 1000) - clip.startTick;
            const seconds = (now.ms(clip.startTick + ticks) - now.ms(clip.startTick)) / 1000;
            const factor = (seconds * rate) / clip.lengthSamples;
            if (Math.abs(factor - 1) <= OFF) {
              continue;
            }
            // shortcut: one factor for the whole clip – across a ramp its middle is a little off; stretch piece by piece when it is heard
            const channels = await audio.read(clip.sourceId, clip.offsetSamples, clip.lengthSamples);
            const writer = await audio.create({ sampleRate: rate, channels: channels.length });
            writer.write(channels.map((c) => stretch(c, factor, rate)));
            const source = await writer.finish();
            Object.assign(clip, {
              sourceId: source.id,
              offsetSamples: 0,
              lengthSamples: source.frames,
              fadeInSamples: Math.min(source.frames, Math.round(clip.fadeInSamples * factor)),
              fadeOutSamples: Math.min(source.frames, Math.round(clip.fadeOutSamples * factor)),
            });
            stretched++;
          }
        }
        delete store.project.followFrom;
        return stretched;
      },
    }),
  ];
}
