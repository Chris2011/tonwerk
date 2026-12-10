import type { TrackBase } from '@/project/types';

type ChannelTrack = Pick<TrackBase, 'id' | 'mute' | 'solo' | 'volumeDb' | 'pan'>;

/** Quiet enough to be nothing (dB). */
const SILENT_DB = -96;
/** How fast a fader follows (seconds): at once for the ear, without a crackle. */
const FOLLOW_S = 0.01;

export const gainOf = (db: number): number => (db <= SILENT_DB ? 0 : 10 ** (db / 20));

/** How loud each track is in the mix, 0 for one that is muted – or not soloed while another is. */
export function levelsOf(tracks: readonly ChannelTrack[]): Map<string, number> {
  const solo = tracks.some((t) => t.solo);
  return new Map(tracks.map((t) => [t.id, t.mute || (solo && !t.solo) ? 0 : gainOf(t.volumeDb)]));
}

/**
 * The channels of a project: one a track, fader → pan → `out`. Built in the context it is given, so an export sounds
 * like the player (ADR-007).
 */
export class Channels {
  private readonly nodes = new Map<string, { fader: GainNode; pan: StereoPannerNode }>();

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
  ) {}

  /** Makes the channels those of these tracks. */
  update(tracks: readonly ChannelTrack[]): void {
    const levels = levelsOf(tracks);
    for (const [id, { pan }] of this.nodes) {
      if (!levels.has(id)) {
        pan.disconnect();
        this.nodes.delete(id);
      }
    }
    for (const track of tracks) {
      const level = levels.get(track.id)!;
      const node = this.nodes.get(track.id);
      if (node) {
        node.fader.gain.setTargetAtTime(level, this.ctx.currentTime, FOLLOW_S);
        node.pan.pan.setTargetAtTime(track.pan, this.ctx.currentTime, FOLLOW_S);
        continue;
      }
      const fader = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();
      // Always two channels into the panner: in the middle it plays a stereo signal as it is, but a mono one 3 dB softer.
      fader.channelCount = 2;
      fader.channelCountMode = 'explicit';
      fader.gain.value = level;
      pan.pan.value = track.pan;
      fader.connect(pan).connect(this.out);
      this.nodes.set(track.id, { fader, pan });
    }
  }

  /** Where what a track plays goes in; undefined for a track that is not there. */
  input(trackId: string): AudioNode | undefined {
    return this.nodes.get(trackId)?.fader;
  }
}
