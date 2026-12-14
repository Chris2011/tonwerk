import { shallowReactive } from 'vue';

/** How the mix is heard right now – never what is saved or exported. */
export interface Listening {
  /** Quieter by `DIM_DB`, to talk without stopping. */
  dim: boolean;
  /** Left and right as one, to hear whether the mix still works on a phone speaker. */
  mono: boolean;
  /** Only this track is heard (with the buses it feeds), the solos of the song left as they are. */
  trackId?: string;
}

const DIM_DB = -20;

/** Between the mix and the speakers: dimmed and summed to mono on request. */
export class ListenNode {
  readonly input: GainNode;
  private readonly stereo: GainNode;
  private readonly mono: GainNode;
  readonly state = shallowReactive<Listening>({ dim: false, mono: false });

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.input = ctx.createGain();
    this.stereo = ctx.createGain();
    // one channel, explicit: the browser mixes left and right into it, and plays it on both sides again
    this.mono = ctx.createGain();
    this.mono.channelCount = 1;
    this.mono.channelCountMode = 'explicit';
    this.mono.gain.value = 0;
    this.input.connect(this.stereo).connect(out);
    this.input.connect(this.mono).connect(out);
  }

  set(listening: Partial<Listening>): void {
    Object.assign(this.state, listening);
    this.input.gain.value = this.state.dim ? 10 ** (DIM_DB / 20) : 1;
    this.stereo.gain.value = this.state.mono ? 0 : 1;
    this.mono.gain.value = this.state.mono ? 1 : 0;
  }
}
