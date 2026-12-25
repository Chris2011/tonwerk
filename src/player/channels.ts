import { paramsOf, type AutomatedParam, type Effect, type EffectRegistry } from '@/effects/effects';
import { activeLanes, AUTOMATION_RANGE, insertTarget, reach } from '@/project/automation';
import { isFolder } from '@/project/routing';
import { MASTER, type AutomationTarget, type TrackBase, type Vca } from '@/project/types';

type ChannelTrack = Pick<TrackBase, 'id' | 'mute' | 'solo' | 'volumeDb' | 'pan' | 'sends' | 'trimDb' | 'phase' | 'vca' | 'folder'> & {
  kind?: string;
  folded?: boolean;
  inserts?: TrackBase['inserts'];
  automation?: TrackBase['automation'];
  controls?: TrackBase['controls'];
};

/** Quiet enough to be nothing (dB). */
const SILENT_DB = -96;
/** How fast a fader follows (seconds): at once for the ear, without a crackle. */
const FOLLOW_S = 0.01;
const METER_SIZE = 1024;

export const gainOf = (db: number): number => (db <= SILENT_DB ? 0 : 10 ** (db / 20));

/**
 * Whether each track is heard: not muted, and soloed if any is – itself or the folder it lies in, for both. Buses are
 * always heard unless muted: they carry the soloed.
 */
export function audibleOf(tracks: readonly ChannelTrack[]): Map<string, boolean> {
  const solo = tracks.some((t) => t.solo && (t.kind !== 'bus' || isFolder(t)));
  const folders = new Map(tracks.filter(isFolder).map((t) => [t.id, t]));
  return new Map(
    tracks.map((t) => {
      const folder = t.folder ? folders.get(t.folder) : undefined;
      return [t.id, !t.mute && !folder?.mute && (!solo || t.solo || !!folder?.solo || t.kind === 'bus')];
    }),
  );
}

/** How loud each track is in the mix, 0 for one that is not heard. */
export function levelsOf(tracks: readonly ChannelTrack[]): Map<string, number> {
  const audible = audibleOf(tracks);
  return new Map(tracks.map((t) => [t.id, audible.get(t.id) ? gainOf(t.volumeDb) : 0]));
}

interface Channel {
  /** Where a track's sound comes in; heard or not (mute, solo). */
  input: GainNode;
  /** After the inserts: sends before the fader take it from here. */
  post: GainNode;
  /** The effects of its slots, by slot id, and the order they were joined in. */
  slots: Map<string, { effect: string; instance: Effect }>;
  chain: string;
  fader: GainNode;
  pan: StereoPannerNode;
  /** Where it plays into: the master, or its folder. */
  out: AudioNode;
  meter: AnalyserNode;
}

/**
 * The channels of a project: one a track, input (mute, solo, trim, phase) → inserts → fader → pan → its folder or the master → `out`, with sends to buses before
 * or after the fader. Built in the context it is given, so an export sounds like the player (ADR-007).
 */
export class Channels {
  private readonly nodes = new Map<string, Channel>();
  private readonly master: GainNode;
  /** The whole mix before the master fader: the channels play in here, through its effects (mastering). */
  private readonly mix: Pick<Channel, 'input' | 'post' | 'slots' | 'chain'>;
  private readonly masterMeter: AnalyserNode;
  private sends: { from: AudioNode; gain: GainNode }[] = [];
  /** What the sends were made from: made anew only when that changes, else only their levels follow. */
  private routing = '';
  /** Tracks into the keys of effects that listen to them (sidechain), and what they were made from. */
  private keys: { from: AudioNode; to: AudioNode }[] = [];
  private keyed = '';
  /** Silence that never ends, led into every driven key: once its track's sounds are over, the key would have no channels, as if nothing drove the effect. */
  private silence: ConstantSourceNode | undefined;
  /** What each track's VCA adds to its level (dB), also under a line of automation. */
  private vcaDb = new Map<string, number>();
  /** The smart controls of each track, for their lines. */
  private controls = new Map<string, TrackBase['controls']>();
  private readonly buffer = new Float32Array(METER_SIZE);

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
    /** Who makes the effects of the inserts; without it they are left out. */
    private readonly effects?: Pick<EffectRegistry, 'get'>,
  ) {
    this.master = ctx.createGain();
    this.masterMeter = this.meterOn(this.master);
    this.master.connect(out);
    this.mix = { input: ctx.createGain(), post: ctx.createGain(), slots: new Map(), chain: '' };
    this.mix.input.connect(this.mix.post).connect(this.master);
  }

  /**
   * Makes the channels those of these tracks, with their sends; the master at `masterDb` after its effects
   * (`masterInserts`); VCAs add to their tracks.
   */
  update(given: readonly ChannelTrack[], masterDb = 0, vcas: readonly Vca[] = [], masterInserts: TrackBase['inserts'] = []): void {
    const byId = new Map(vcas.map((v) => [v.id, v]));
    this.vcaDb = new Map();
    const tracks = given.map((t) => {
      const vca = t.vca ? byId.get(t.vca) : undefined;
      if (!vca) {
        return t;
      }
      this.vcaDb.set(t.id, vca.volumeDb);
      return { ...t, mute: t.mute || vca.mute, volumeDb: t.volumeDb + vca.volumeDb };
    });
    const audible = audibleOf(tracks);
    this.controls = new Map(tracks.map((t) => [t.id, t.controls]));
    this.follow(this.master.gain, gainOf(masterDb));
    this.insert(this.mix, masterInserts, []);
    for (const [id, channel] of this.nodes) {
      if (!audible.has(id)) {
        channel.pan.disconnect();
        channel.input.disconnect();
        channel.post.disconnect();
        channel.slots.forEach(({ instance }) => instance.dispose());
        this.nodes.delete(id);
      }
    }
    for (const track of tracks) {
      const channel = this.nodes.get(track.id) ?? this.make(track.id);
      // heard or not, its trim, and its phase turned by a negative gain
      this.follow(channel.input.gain, audible.get(track.id) ? gainOf(track.trimDb ?? 0) * (track.phase ? -1 : 1) : 0);
      // a lane of automation moves these while it plays
      // a smart control's line moves what it is turned to
      const lanes = activeLanes(track.automation).flatMap((lane) => reach(lane.target, track.controls).map((r) => r.target));
      if (!lanes.includes('volume')) {
        this.follow(channel.fader.gain, gainOf(track.volumeDb));
      }
      if (!lanes.includes('pan')) {
        this.follow(channel.pan.pan, track.pan);
      }
      this.insert(channel, track.inserts ?? [], lanes);
    }
    const folders = new Set(tracks.filter(isFolder).map((t) => t.id));
    for (const { id, folder } of tracks) {
      const channel = this.nodes.get(id)!;
      const out = (folder && folders.has(folder) && this.nodes.get(folder)?.input) || this.mix.input;
      if (out !== channel.out) {
        channel.pan.disconnect(channel.out);
        channel.pan.connect(out);
        channel.out = out;
      }
    }
    this.connectSends(tracks);
    this.connectKeys(tracks);
  }

  /** Where what a track plays goes in; undefined for a track that is not there. */
  input(trackId: string): AudioNode | undefined {
    return this.nodes.get(trackId)?.input;
  }

  /** What a lane of a track moves, and how a lane's value becomes each parameter's: dB → gain for volume, an effect's own. */
  automatable(trackId: string, target: AutomationTarget): readonly AutomatedParam[] {
    const reached = reach(target, this.controls.get(trackId));
    if (reached.length !== 1 || reached[0]!.target !== target) {
      return reached.flatMap((r) =>
        this.automatable(trackId, r.target).map(({ param, scale }) => ({ param, scale: (v: number) => scale(r.scale(v)) })),
      );
    }
    const channel = this.nodes.get(trackId);
    const knob = insertTarget(target);
    if (!channel) {
      return [];
    }
    if (knob) {
      return channel.slots.get(knob.slot)?.instance.params?.(knob.knob) ?? [];
    }
    return target === 'volume'
      ? [{ param: channel.fader.gain, scale: (db) => (db <= AUTOMATION_RANGE.volume[0] ? 0 : gainOf(db + (this.vcaDb.get(trackId) ?? 0))) }]
      : [{ param: channel.pan.pan, scale: (pan) => Math.max(-1, Math.min(1, pan)) }];
  }

  /** The effect in a slot of a track, or of the master. */
  effect(trackId: string, slotId: string): Effect | undefined {
    return (trackId === MASTER ? this.mix : this.nodes.get(trackId))?.slots.get(slotId)?.instance;
  }

  /** Once every effect is there and has what was sent to it. Rejects when one could not be loaded. */
  async ready(): Promise<void> {
    const channels = [this.mix, ...this.nodes.values()];
    await Promise.all(channels.flatMap(({ slots }) => [...slots.values()].map(({ instance }) => instance.ready?.())));
  }

  /** How loud each channel is now, after its fader – its highest sample, 0 … 1 (and more when too loud); `master` too. */
  peaks(): Map<string, number> {
    const out = new Map([...this.nodes].map(([id, { meter }]) => [id, this.peakOf(meter)]));
    out.set('master', this.peakOf(this.masterMeter));
    return out;
  }

  private make(id: string): Channel {
    const input = this.ctx.createGain();
    const post = this.ctx.createGain();
    const fader = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    // Always two channels into the panner: in the middle it plays a stereo signal as it is, but a mono one 3 dB softer.
    input.channelCount = 2;
    input.channelCountMode = 'explicit';
    input.connect(post);
    post.connect(fader).connect(pan).connect(this.mix.input);
    const channel = { input, post, fader, pan, out: this.mix.input, meter: this.meterOn(pan), slots: new Map(), chain: '' };
    this.nodes.set(id, channel);
    return channel;
  }

  /** The effects of a channel's slots: made, set, and joined in their order between input and post. */
  private insert(
    channel: Pick<Channel, 'input' | 'post' | 'slots' | 'chain'>,
    inserts: NonNullable<ChannelTrack['inserts']>,
    lanes: readonly string[],
  ): void {
    const wanted = inserts.filter((slot) => this.effects?.get(slot.effect));
    for (const [id, { effect, instance }] of channel.slots) {
      if (!wanted.some((slot) => slot.id === id && slot.effect === effect)) {
        instance.dispose();
        channel.slots.delete(id);
      }
    }
    for (const slot of wanted) {
      const type = this.effects!.get(slot.effect)!;
      const params = paramsOf(type, slot.params);
      const made = channel.slots.get(slot.id);
      // the knobs a line moves are left to it
      const automated = new Set(lanes.flatMap((target) => (target.startsWith(`insert:${slot.id}:`) ? [target.split(':')[2]!] : [])));
      if (made) {
        made.instance.set(params, automated, slot.state);
      } else {
        channel.slots.set(slot.id, { effect: slot.effect, instance: type.create(this.ctx, params, slot.state) });
      }
    }
    const playing = wanted.filter((slot) => !slot.bypass).map((slot) => channel.slots.get(slot.id)!.instance);
    const chain = wanted
      .filter((slot) => !slot.bypass)
      .map((slot) => slot.id)
      .join();
    if (chain === channel.chain) {
      return;
    }
    channel.chain = chain;
    channel.input.disconnect();
    channel.slots.forEach(({ instance }) => instance.output.disconnect());
    let from: AudioNode = channel.input;
    for (const effect of playing) {
      from.connect(effect.input);
      from = effect.output;
    }
    from.connect(channel.post);
  }

  /** Every send anew: cheap, and nothing is left over when one goes. Only tracks and folders send, only to buses. */
  private connectSends(tracks: readonly ChannelTrack[]): void {
    const sends = (t: ChannelTrack) => t.kind !== 'bus' || isFolder(t);
    const wanted = tracks.flatMap((t) => (!sends(t) ? [] : t.sends.map((s) => ({ ...s, from: t.id }))));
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
    const buses = new Set(tracks.filter((t) => t.kind === 'bus' && !isFolder(t)).map((t) => t.id));
    this.sends = tracks.flatMap((track) =>
      !sends(track)
        ? []
        : track.sends.flatMap(({ target, levelDb, preFader }) => {
            const from = this.nodes.get(track.id)!;
            const to = buses.has(target) ? this.nodes.get(target) : undefined;
            if (!to) {
              return [];
            }
            const gain = this.ctx.createGain();
            gain.gain.value = gainOf(levelDb);
            const tap = preFader ? from.post : from.pan;
            tap.connect(gain).connect(to.input);
            return [{ from: tap, gain }];
          }),
    );
  }

  /** Every key anew when what they are made of changes: a track's sound after its effects, before its fader. */
  private connectKeys(tracks: readonly ChannelTrack[]): void {
    const wanted = tracks.flatMap((t) =>
      (t.inserts ?? []).flatMap((slot) => (slot.key ? [{ track: t.id, slot: slot.id, effect: slot.effect, key: slot.key }] : [])),
    );
    const keyed = JSON.stringify(wanted);
    if (keyed === this.keyed) {
      return;
    }
    this.keyed = keyed;
    for (const { from, to } of this.keys) {
      this.silence?.disconnect(to);
      try {
        from.disconnect(to);
      } catch {
        // its track went, and took the connection with it
      }
    }
    this.keys = wanted.flatMap(({ track, slot, key }) => {
      const from = this.nodes.get(key)?.post;
      const to = this.nodes.get(track)?.slots.get(slot)?.instance.key;
      if (!from || !to) {
        return [];
      }
      from.connect(to);
      if (!this.silence) {
        this.silence = this.ctx.createConstantSource();
        this.silence.offset.value = 0;
        this.silence.start();
      }
      this.silence.connect(to);
      return [{ from, to }];
    });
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
