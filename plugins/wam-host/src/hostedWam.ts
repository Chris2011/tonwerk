import type { WamEvent, WamParameterDataMap, WebAudioModule } from '@webaudiomodules/api';
import { AppError, type AutomatedParam, type Effect, type Instrument } from '@/plugin-api';

/** Longer than this and a module counts as not loaded: the song must not wait for ever (ms). */
const PATIENCE_MS = 20_000;
/** How long a module may go on loading before an export begins (ms). */
const SETTLE_MS = 500;
/** A note ends this much before its time, so the same note right after it begins anew (seconds). */
const GAP_S = 0.001;
const SHORTEST_S = 0.005;

type Values = Readonly<Record<string, number>>;

const dataOf = (values: Values): WamParameterDataMap =>
  Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { id, value, normalized: false }]));

/** The knobs of a module as they are now. */
export async function valuesOf(wam: WebAudioModule): Promise<Record<string, number>> {
  return Object.fromEntries(Object.values(await wam.audioNode.getParameterValues()).map(({ id, value }) => [id, value]));
}

const isOffline = (ctx: BaseAudioContext): ctx is OfflineAudioContext => 'startRendering' in ctx;
/** Samples a context renders at once. */
const BLOCK = 128;
/** Where each export stops for a moment, and for which modules. */
const stops = new WeakMap<BaseAudioContext, Map<number, Set<HostedWam>>>();

/**
 * Many instruments act on a note only on the page, where an export – faster than the sound – would be long past it. So it
 * stops after the block of the note until they have answered. Not in every browser (Firefox cannot stop one): such
 * modules are silent or late in the file there.
 */
function stopAfter(time: number, ctx: BaseAudioContext, wam: HostedWam): void {
  if (!isOffline(ctx) || typeof ctx.suspend !== 'function') {
    return;
  }
  const frame = (Math.floor(Math.round(time * ctx.sampleRate) / BLOCK) + 1) * BLOCK;
  if (frame >= ctx.length) {
    return;
  }
  const mine = stops.get(ctx) ?? new Map<number, Set<HostedWam>>();
  stops.set(ctx, mine);
  const waiting = mine.get(frame);
  if (waiting) {
    waiting.add(wam);
    return;
  }
  const all = new Set([wam]);
  mine.set(frame, all);
  ctx
    // a sample into the block: rounded down it is its beginning
    .suspend((frame + 1) / ctx.sampleRate)
    .then(() => Promise.allSettled([...all].map((one) => one.answered())).then(() => ctx.resume()))
    .catch(() => {});
}

export class HostedWam {
  /** There once it has loaded and has its settings. */
  private wam: WebAudioModule | undefined;
  private readonly loaded: Promise<void>;
  /** What is sent to it goes in order, and only once it is there. */
  private queue: Promise<unknown>;
  private disposed = false;
  private untouched = '';
  private kept: string | undefined;
  private sent: Values = {};
  /** What each knob's line still has to come, for when only one line is dropped. */
  private readonly lines = new Map<string, WamEvent[]>();

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly name: string,
    make: () => Promise<WebAudioModule>,
    state: string | undefined,
    joined: (node: AudioNode) => void,
  ) {
    this.kept = state;
    this.loaded = make().then(async (wam) => {
      this.untouched = JSON.stringify(await wam.audioNode.getState());
      if (state !== undefined) {
        await wam.audioNode.setState(JSON.parse(state));
      }
      if (this.disposed) {
        wam.audioNode.destroy();
        return;
      }
      if (isOffline(ctx)) {
        // some say they are there while they still fetch: heard live that is a moment, in a file the first notes
        await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
      }
      this.wam = wam;
      joined(wam.audioNode);
    });
    this.queue = this.loaded;
    // told where it is waited for: `ready`
    this.loaded.catch(() => {});
  }

  get node(): WebAudioModule['audioNode'] | undefined {
    return this.wam?.audioNode;
  }

  private send(what: (wam: WebAudioModule) => unknown): void {
    this.queue = this.queue.then(() => this.wam && what(this.wam));
    this.queue.catch(() => {});
  }

  /** Bytes of MIDI at a time, in an export with a stop after them. */
  midi(time: number, ...bytes: [number, number, number]): void {
    this.wam?.audioNode.scheduleEvents({ type: 'wam-midi', time, data: { bytes } });
    stopAfter(time, this.ctx, this);
  }

  /** Once it has answered: what came before has been dealt with. */
  async answered(): Promise<void> {
    await this.wam?.audioNode.getParameterValues();
  }

  /** Loaded, and what was sent has arrived: its answer comes after everything before it. */
  async ready(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('It does not answer')), PATIENCE_MS)));
    try {
      await Promise.race([this.queue.then(() => this.answered()), late]);
    } catch (error) {
      if (!this.disposed) {
        throw new AppError('wam-host.notLoaded', String(error), { name: this.name });
      }
    } finally {
      clearTimeout(timer);
    }
  }

  restore(state: string | undefined): void {
    if (state === this.kept) {
      return;
    }
    this.kept = state;
    this.sent = {};
    this.send((wam) => wam.audioNode.setState(JSON.parse(state ?? this.untouched)));
  }

  /** Turns the knobs that changed; those a line moves are left to it. */
  set(values: Values, automated?: ReadonlySet<string>): void {
    const turned = Object.fromEntries(Object.entries(values).filter(([id, v]) => this.sent[id] !== v && !automated?.has(id)));
    this.sent = { ...this.sent, ...turned };
    if (Object.keys(turned).length) {
      this.send((wam) => wam.audioNode.setParameterValues(dataOf(turned)));
    }
  }

  /** Its settings now, to keep: what it says of itself, and its knobs. */
  async snapshot(): Promise<{ state: string; params: Record<string, number> } | undefined> {
    await this.ready();
    if (!this.wam) {
      return undefined;
    }
    const params = await valuesOf(this.wam);
    const state = JSON.stringify(await this.wam.audioNode.getState());
    // it has these already
    this.kept = state;
    this.sent = params;
    return { state, params };
  }

  /** Its own window. Gives back how to close it. */
  async window(): Promise<{ element: Element; close(): void }> {
    await this.ready();
    const { wam } = this;
    if (!wam) {
      throw new AppError('wam-host.noWindow', 'The module is gone', { name: this.name });
    }
    try {
      const element = await wam.createGui();
      return { element, close: () => wam.destroyGui(element) };
    } catch (error) {
      throw new AppError('wam-host.noWindow', String(error), { name: this.name });
    }
  }

  /**
   * A knob as an audio parameter a line can move. A module takes events instead: the line, which comes in short pieces,
   * becomes a step at the end of each.
   */
  line(id: string): AutomatedParam['param'] {
    const at = (value: number, time: number) => {
      const event: WamEvent = { type: 'wam-automation', time, data: { id, value, normalized: false } };
      const now = this.ctx.currentTime;
      this.lines.set(id, [...(this.lines.get(id) ?? []).filter((e) => e.time! >= now), event]);
      this.send((wam) => wam.audioNode.scheduleEvents(event));
      return undefined as never;
    };
    return {
      setValueAtTime: at,
      linearRampToValueAtTime: at,
      cancelScheduledValues: (from) => {
        this.lines.set(
          id,
          (this.lines.get(id) ?? []).filter((e) => e.time! < from),
        );
        const now = this.ctx.currentTime;
        // it can only forget everything: the lines of the other knobs are told again
        const left = [...this.lines.values()].flat().filter((e) => e.time! >= now);
        this.send((wam) => {
          wam.audioNode.clearEvents();
          wam.audioNode.scheduleEvents(...left);
        });
        return undefined as never;
      },
    };
  }

  dispose(): void {
    this.disposed = true;
    const { wam } = this;
    this.wam = undefined;
    try {
      wam?.audioNode.disconnect();
      wam?.audioNode.destroy();
    } catch {
      // not every module can be taken apart; it is out of the sound anyway
    }
  }
}

/** The module behind an effect or an instrument of ours, for its window. */
const hosted = new WeakMap<object, HostedWam>();
export const hostedOf = (made: object | undefined): HostedWam | undefined => (made ? hosted.get(made) : undefined);

interface Making {
  ctx: BaseAudioContext;
  name: string;
  make: () => Promise<WebAudioModule>;
  state?: string;
}

/** A module in a slot of a channel; until it has loaded the sound goes past it. */
export function wamEffect({ ctx, name, make, state }: Making, params: Values): Effect {
  const input = ctx.createGain();
  const output = ctx.createGain();
  input.connect(output);
  const wam = new HostedWam(ctx, name, make, state, (node) => {
    input.disconnect(output);
    input.connect(node).connect(output);
  });
  wam.set(params);
  const lines = new Map<string, AutomatedParam['param']>();
  const effect: Effect = {
    input,
    output,
    ready: () => wam.ready(),
    set(values, automated, kept) {
      wam.restore(kept);
      wam.set(values, automated);
    },
    params(id) {
      const param = lines.get(id) ?? wam.line(id);
      lines.set(id, param);
      return [{ param, scale: (value) => value }];
    },
    dispose() {
      input.disconnect();
      wam.dispose();
    },
  };
  hosted.set(effect, wam);
  return effect;
}

/** A module that plays the notes of a track; notes before it has loaded are lost. */
export function wamInstrument({ ctx, name, make, state }: Making, out: AudioNode): Instrument {
  const wam = new HostedWam(ctx, name, make, state, (node) => node.connect(out));
  /** Notes that were begun, and when they end (∞ while held). */
  let begun: { pitch: number; end: number }[] = [];
  const begin = (pitch: number, velocity: number, time: number, end: number) => {
    const note = { pitch, end };
    begun = [...begun.filter((n) => n.end > ctx.currentTime), note];
    wam.midi(time, 0x90, pitch, velocity);
    return note;
  };
  const instrument: Instrument = {
    ready: () => wam.ready(),
    restore: (kept) => wam.restore(kept),
    play({ pitch, velocity, time, duration }) {
      const end = time + Math.max(SHORTEST_S, duration - GAP_S);
      begin(pitch, velocity, time, end);
      wam.midi(end, 0x80, pitch, 0);
    },
    hold({ pitch, velocity, time }) {
      const note = begin(pitch, velocity, time, Infinity);
      return (at) => {
        note.end = at;
        wam.midi(at, 0x80, pitch, 0);
      };
    },
    silence(at) {
      wam.node?.clearEvents();
      new Set(begun.map((n) => n.pitch)).forEach((pitch) => wam.midi(at, 0x80, pitch, 0));
      begun = [];
    },
    dispose: () => wam.dispose(),
  };
  hosted.set(instrument, wam);
  return instrument;
}
