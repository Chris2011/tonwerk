import type { TrackBase } from '@/project/types';

type ChannelTrack = Pick<TrackBase, 'id' | 'mute' | 'solo' | 'volumeDb' | 'pan' | 'sends'> & { kind?: string };

/** Quiet enough to be nothing (dB). */
const SILENT_DB = -96;
/** How fast a fader follows (seconds): at once for the ear, without a crackle. */
const FOLLOW_S = 0.01;
const METER_SIZE = 1024;

export const gainOf = (db: number): number => (db <= SILENT_DB ? 0 : 10 ** (db / 20));

/** Whether each track is heard: not muted, and soloed if any is. Buses are always heard unless muted – they carry the soloed. */
export function audibleOf(tracks: readonly ChannelTrack[]): Map<string, boolean> {
  const solo = tracks.some((t) => t.solo && t.kind !== 'bus');
  return new Map(tracks.map((t) => [t.id, !t.mute && (!solo || t.solo || t.kind === 'bus')]));
}

/** How loud each track is in the mix, 0 for one that is not heard. */
export function levelsOf(tracks: readonly ChannelTrack[]): Map<string, number> {
  const audible = audibleOf(tracks);
  return new Map(tracks.map((t) => [t.id, audible.get(t.id) ? gainOf(t.volumeDb) : 0]));
}

interface Channel {
  /** Where a track's sound comes in; heard or not (mute, solo); sends before the fader take it from here. */
  input: GainNode;
  fader: GainNode;
  pan: StereoPannerNode;
  meter: AnalyserNode;
}

/**
 * The channels of a project: one a track, input → fader → pan → master → `out`, with sends to buses before or after
 * the fader. Built in the context it is given, so an export sounds like the player (ADR-007).
 */
export class Channels {
  private readonly nodes = new Map<string, Channel>();
  private readonly master: GainNode;
  private readonly masterMeter: AnalyserNode;
  private sends: { from: AudioNode; gain: GainNode }[] = [];
  /** What the sends were made from: made anew only when that changes, else only their levels follow. */
  private routing = '';
  private readonly buffer = new Float32Array(METER_SIZE);

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
  ) {
    this.master = ctx.createGain();
    this.masterMeter = this.meterOn(this.master);
    this.master.connect(out);
  }

  /** Makes the channels those of these tracks, with their sends; the master at `masterDb`. */
  update(tracks: readonly ChannelTrack[], masterDb = 0): void {
    const audible = audibleOf(tracks);
    this.follow(this.master.gain, gainOf(masterDb));
    for (const [id, channel] of this.nodes) {
      if (!audible.has(id)) {
        channel.pan.disconnect();
        channel.input.disconnect();
        this.nodes.delete(id);
      }
    }
    for (const track of tracks) {
      const channel = this.nodes.get(track.id) ?? this.make(track.id);
      this.follow(channel.input.gain, audible.get(track.id) ? 1 : 0);
      this.follow(channel.fader.gain, gainOf(track.volumeDb));
      this.follow(channel.pan.pan, track.pan);
    }
    this.connectSends(tracks);
  }

  /** Where what a track plays goes in; undefined for a track that is not there. */
  input(trackId: string): AudioNode | undefined {
    return this.nodes.get(trackId)?.input;
  }

  /** How loud each channel is now, after its fader – its highest sample, 0 … 1 (and more when too loud); `master` too. */
  peaks(): Map<string, number> {
    const out = new Map([...this.nodes].map(([id, { meter }]) => [id, this.peakOf(meter)]));
    out.set('master', this.peakOf(this.masterMeter));
    return out;
  }

  private make(id: string): Channel {
    const input = this.ctx.createGain();
    const fader = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    // Always two channels into the panner: in the middle it plays a stereo signal as it is, but a mono one 3 dB softer.
    input.channelCount = 2;
    input.channelCountMode = 'explicit';
    input.connect(fader).connect(pan).connect(this.master);
    const channel = { input, fader, pan, meter: this.meterOn(pan) };
    this.nodes.set(id, channel);
    return channel;
  }

  /** Every send anew: cheap, and nothing is left over when one goes. Only tracks send, only to buses. */
  private connectSends(tracks: readonly ChannelTrack[]): void {
    const wanted = tracks.flatMap((t) => (t.kind === 'bus' ? [] : t.sends.map((s) => ({ ...s, from: t.id }))));
    const routing = JSON.stringify([tracks.map((t) => [t.id, t.kind]), wanted.map((s) => [s.from, s.target, s.preFader])]);
    if (routing === this.routing) {
      // the same sends: only their levels may have moved
      const live = wanted.filter((s) => this.nodes.has(s.target));
      live.forEach((s, i) => this.sends[i] && this.follow(this.sends[i].gain.gain, gainOf(s.levelDb)));
      return;
    }
    this.routing = routing;
    this.sends.forEach(({ from, gain }) => {
      from.disconnect(gain);
      gain.disconnect();
    });
    const buses = new Set(tracks.filter((t) => t.kind === 'bus').map((t) => t.id));
    this.sends = tracks.flatMap((track) =>
      track.kind === 'bus'
        ? []
        : track.sends.flatMap(({ target, levelDb, preFader }) => {
            const from = this.nodes.get(track.id)!;
            const to = buses.has(target) ? this.nodes.get(target) : undefined;
            if (!to) {
              return [];
            }
            const gain = this.ctx.createGain();
            gain.gain.value = gainOf(levelDb);
            const tap = preFader ? from.input : from.pan;
            tap.connect(gain).connect(to.input);
            return [{ from: tap, gain }];
          }),
    );
  }

  private meterOn(node: AudioNode): AnalyserNode {
    const meter = this.ctx.createAnalyser();
    meter.fftSize = METER_SIZE;
    node.connect(meter);
    return meter;
  }

  private peakOf(meter: AnalyserNode): number {
    meter.getFloatTimeDomainData(this.buffer);
    let peak = 0;
    for (const v of this.buffer) {
      peak = Math.max(peak, Math.abs(v));
    }
    return peak;
  }

  private follow(param: AudioParam, value: number): void {
    // an offline context renders from 0: there the value is simply set
    if (this.ctx.currentTime === 0) {
      param.value = value;
    } else {
      param.setTargetAtTime(value, this.ctx.currentTime, FOLLOW_S);
    }
  }
}
