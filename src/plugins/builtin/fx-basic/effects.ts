import type { AutomatedParam, Effect, EffectType } from '@/plugin-api';
import { reverbImpulse } from './impulse';
import { driveCurve } from './shapes';
// Vite query import (the bundled worklet's URL); the linter cannot resolve it.
// oxlint-disable-next-line import/default
import gateUrl from './gate.worklet.ts?worker&url';
// oxlint-disable-next-line import/default
import duckUrl from './duck.worklet.ts?worker&url';

type Params = Readonly<Record<string, number>>;
const at = (ctx: BaseAudioContext) => ctx.currentTime;
/** Knobs follow this fast (seconds): no crackle while one is turned. */
const FOLLOW_S = 0.02;
const follow = (param: AudioParam, value: number, ctx: BaseAudioContext) =>
  ctx.currentTime === 0 ? (param.value = value) : param.setTargetAtTime(value, at(ctx), FOLLOW_S);
const gain = (db: number) => 10 ** (db / 20);

/**
 * The knobs of one effect: each turns its audio parameters – unless a line of automation moves them – and is
 * remembered, so that automation finds what a knob moves.
 */
function knobs(ctx: BaseAudioContext) {
  const moved = new Map<string, AutomatedParam[]>();
  let automated: ReadonlySet<string> = new Set();
  return {
    hold: (keys: ReadonlySet<string> = new Set()) => (automated = keys),
    knob(key: string, param: AudioParam, scale: (value: number) => number, value: number): void {
      const list = moved.get(key) ?? [];
      if (!list.some((m) => m.param === param)) {
        list.push({ param, scale });
        moved.set(key, list);
      }
      if (!automated.has(key)) {
        follow(param, scale(value), ctx);
      }
    },
    params: (id: string) => moved.get(id) ?? [],
  };
}

/** An effect around nodes from `input` to `output`. */
function effect(
  input: AudioNode,
  output: AudioNode,
  set: (p: Params, automated?: ReadonlySet<string>) => void,
  nodes: AudioNode[],
  k?: ReturnType<typeof knobs>,
): Effect {
  return { input, output, set, params: k?.params, dispose: () => nodes.forEach((n) => n.disconnect()) };
}

export const eq: EffectType = {
  id: 'fx-basic.eq',
  name: 'fx-basic.eq.name',
  params: [
    { id: 'low', name: 'fx-basic.eq.low', min: -12, max: 12, step: 0.5, default: 0, unit: 'dB' },
    { id: 'mid', name: 'fx-basic.eq.mid', min: -12, max: 12, step: 0.5, default: 0, unit: 'dB' },
    { id: 'midFreq', name: 'fx-basic.eq.midFreq', min: 200, max: 5000, step: 10, default: 1000, unit: 'Hz' },
    { id: 'high', name: 'fx-basic.eq.high', min: -12, max: 12, step: 0.5, default: 0, unit: 'dB' },
  ],
  presets: [
    { id: 'warm', name: 'fx-basic.eq.warm', params: { low: 3, mid: 0, midFreq: 1000, high: -2 } },
    { id: 'bright', name: 'fx-basic.eq.bright', params: { low: -1, mid: 0, midFreq: 1000, high: 4 } },
    { id: 'clear', name: 'fx-basic.eq.clear', params: { low: -2, mid: -3, midFreq: 400, high: 2 } },
    { id: 'lessBoom', name: 'fx-basic.eq.lessBoom', params: { low: -6, mid: 0, midFreq: 1000, high: 0 } },
  ],
  create(ctx, params) {
    const [low, mid, high] = [ctx.createBiquadFilter(), ctx.createBiquadFilter(), ctx.createBiquadFilter()];
    low.type = 'lowshelf';
    low.frequency.value = 120;
    mid.type = 'peaking';
    mid.Q.value = 1;
    high.type = 'highshelf';
    high.frequency.value = 8000;
    low.connect(mid).connect(high);
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      k.knob('low', low.gain, (v) => v, p.low!);
      k.knob('mid', mid.gain, (v) => v, p.mid!);
      k.knob('midFreq', mid.frequency, (v) => v, p.midFreq!);
      k.knob('high', high.gain, (v) => v, p.high!);
    };
    set(params);
    return effect(low, high, set, [low, mid, high], k);
  },
};

export const compressor: EffectType = {
  id: 'fx-basic.compressor',
  name: 'fx-basic.compressor.name',
  params: [
    { id: 'threshold', name: 'fx-basic.compressor.threshold', min: -60, max: 0, step: 0.5, default: -18, unit: 'dB' },
    { id: 'ratio', name: 'fx-basic.compressor.ratio', min: 1, max: 20, step: 0.5, default: 4, unit: ':1' },
    { id: 'attack', name: 'fx-basic.compressor.attack', min: 1, max: 100, step: 1, default: 10, unit: 'ms' },
    { id: 'release', name: 'fx-basic.compressor.release', min: 30, max: 1000, step: 10, default: 200, unit: 'ms' },
    { id: 'makeup', name: 'fx-basic.compressor.makeup', min: 0, max: 24, step: 0.5, default: 3, unit: 'dB' },
  ],
  presets: [
    { id: 'gentle', name: 'fx-basic.compressor.gentle', params: { threshold: -16, ratio: 2, attack: 15, release: 250, makeup: 2 } },
    { id: 'punchy', name: 'fx-basic.compressor.punchy', params: { threshold: -20, ratio: 4, attack: 20, release: 120, makeup: 4 } },
    { id: 'squash', name: 'fx-basic.compressor.squash', params: { threshold: -30, ratio: 10, attack: 2, release: 80, makeup: 8 } },
  ],
  create(ctx, params) {
    const comp = ctx.createDynamicsCompressor();
    const makeup = ctx.createGain();
    comp.knee.value = 6;
    comp.connect(makeup);
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      k.knob('threshold', comp.threshold, (v) => v, p.threshold!);
      k.knob('ratio', comp.ratio, (v) => v, p.ratio!);
      k.knob('attack', comp.attack, (v) => v / 1000, p.attack!);
      k.knob('release', comp.release, (v) => v / 1000, p.release!);
      k.knob('makeup', makeup.gain, (v) => gain(v), p.makeup!);
    };
    set(params);
    return effect(comp, makeup, set, [comp, makeup], k);
  },
};

/**
 * A limiter: louder by `gain`, but no peak over `ceiling` – a compressor with a hard knee, its highest ratio and the
 * fastest attack. The node lifts its own output by (1 / its gain at full scale)^0.6 (Web Audio spec); `out` takes that back.
 */
export const limiter: EffectType = {
  id: 'fx-basic.limiter',
  name: 'fx-basic.limiter.name',
  params: [
    { id: 'gain', name: 'fx-basic.limiter.gain', min: 0, max: 18, step: 0.5, default: 3, unit: 'dB' },
    { id: 'ceiling', name: 'fx-basic.limiter.ceiling', min: -12, max: 0, step: 0.1, default: -1, unit: 'dB' },
  ],
  presets: [
    { id: 'safe', name: 'fx-basic.limiter.safe', params: { gain: 0, ceiling: -1 } },
    { id: 'louder', name: 'fx-basic.limiter.louder', params: { gain: 4, ceiling: -1 } },
    { id: 'loud', name: 'fx-basic.limiter.loud', params: { gain: 8, ceiling: -1 } },
  ],
  create(ctx, params) {
    const drive = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    const out = ctx.createGain();
    comp.knee.value = 0;
    comp.ratio.value = 20;
    comp.attack.value = 0;
    comp.release.value = 0.05;
    drive.connect(comp).connect(out);
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      k.knob('gain', drive.gain, (v) => gain(v), p.gain!);
      k.knob('ceiling', comp.threshold, (v) => v, p.ceiling!);
      // shortcut: ratio 20, no look-ahead – driven hard, peaks end up to ~1 dB over the ceiling; a true-peak limiter comes with loudness
      k.knob('ceiling', out.gain, (v) => gain(0.6 * v * (1 - 1 / 20)), p.ceiling!);
    };
    set(params);
    return effect(drive, out, set, [drive, comp, out], k);
  },
};

/** Worklets loaded into a context, by URL: each once. */
const loaded = new WeakMap<BaseAudioContext, Map<string, Promise<void>>>();
const loader = (url: string) => (ctx: BaseAudioContext) => {
  const all = loaded.get(ctx) ?? new Map<string, Promise<void>>();
  loaded.set(ctx, all);
  if (!all.has(url)) {
    all.set(url, ctx.audioWorklet.addModule(url));
  }
  return all.get(url)!;
};
const loadGate = loader(gateUrl);
const loadDuck = loader(duckUrl);

/**
 * An effect in an audio worklet whose knobs come by message, with a key (input 1) for the track that drives it. Until
 * the worklet is there the sound passes untouched; an export waits for it (`prepare`).
 */
function workletEffect(ctx: BaseAudioContext, processor: string, load: (ctx: BaseAudioContext) => Promise<void>, params: Params): Effect {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const key = ctx.createGain();
  let current = params;
  let node: AudioWorkletNode | undefined;
  let gone = false;
  input.connect(output);
  void load(ctx).then(() => {
    if (gone) {
      return;
    }
    node = new AudioWorkletNode(ctx, processor, { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [2] });
    // MessagePort.postMessage has no target origin; the rule is meant for window.postMessage.
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    node.port.postMessage(current);
    input.disconnect();
    input.connect(node, 0, 0).connect(output);
    key.connect(node, 0, 1);
  });
  return {
    input,
    output,
    key,
    set(p) {
      current = p;
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      node?.port.postMessage(p);
    },
    dispose() {
      gone = true;
      [input, output, key, node].forEach((n) => n?.disconnect());
    },
  };
}

export const gate: EffectType = {
  id: 'fx-basic.gate',
  name: 'fx-basic.gate.name',
  params: [
    { id: 'threshold', name: 'fx-basic.gate.threshold', min: -80, max: 0, step: 1, default: -45, unit: 'dB', automatable: false },
    { id: 'floor', name: 'fx-basic.gate.floor', min: -80, max: 0, step: 1, default: -60, unit: 'dB', automatable: false },
    { id: 'attack', name: 'fx-basic.gate.attack', min: 0.5, max: 50, step: 0.5, default: 2, unit: 'ms', automatable: false },
    { id: 'hold', name: 'fx-basic.gate.hold', min: 0, max: 500, step: 5, default: 30, unit: 'ms', automatable: false },
    { id: 'release', name: 'fx-basic.gate.release', min: 10, max: 1000, step: 10, default: 120, unit: 'ms', automatable: false },
  ],
  presets: [
    { id: 'light', name: 'fx-basic.gate.light', params: { threshold: -55, floor: -20, attack: 2, hold: 50, release: 200 } },
    { id: 'strict', name: 'fx-basic.gate.strict', params: { threshold: -40, floor: -80, attack: 1, hold: 20, release: 80 } },
  ],
  key: 'fx-basic.gate.key',
  prepare: loadGate,
  create: (ctx, params) => workletEffect(ctx, 'tonwerk-gate', loadGate, params),
};

export const duck: EffectType = {
  id: 'fx-basic.duck',
  name: 'fx-basic.duck.name',
  params: [
    { id: 'threshold', name: 'fx-basic.duck.threshold', min: -60, max: 0, step: 1, default: -30, unit: 'dB', automatable: false },
    { id: 'amount', name: 'fx-basic.duck.amount', min: -40, max: 0, step: 1, default: -12, unit: 'dB', automatable: false },
    { id: 'attack', name: 'fx-basic.duck.attack', min: 1, max: 200, step: 1, default: 10, unit: 'ms', automatable: false },
    { id: 'release', name: 'fx-basic.duck.release', min: 20, max: 2000, step: 10, default: 250, unit: 'ms', automatable: false },
  ],
  presets: [
    { id: 'gentle', name: 'fx-basic.duck.gentle', params: { threshold: -30, amount: -6, attack: 20, release: 400 } },
    { id: 'clear', name: 'fx-basic.duck.clear', params: { threshold: -30, amount: -12, attack: 10, release: 250 } },
    { id: 'pump', name: 'fx-basic.duck.pump', params: { threshold: -24, amount: -24, attack: 2, release: 150 } },
  ],
  key: 'fx-basic.duck.key',
  prepare: loadDuck,
  create: (ctx, params) => workletEffect(ctx, 'tonwerk-duck', loadDuck, params),
};

export const delay: EffectType = {
  id: 'fx-basic.delay',
  name: 'fx-basic.delay.name',
  params: [
    { id: 'time', name: 'fx-basic.delay.time', min: 20, max: 2000, step: 5, default: 375, unit: 'ms' },
    { id: 'feedback', name: 'fx-basic.delay.feedback', min: 0, max: 95, step: 1, default: 35, unit: '%' },
    { id: 'mix', name: 'fx-basic.mix', min: 0, max: 100, step: 1, default: 25, unit: '%' },
    { id: 'tone', name: 'fx-basic.tone', min: 500, max: 12000, step: 100, default: 4000, unit: 'Hz' },
  ],
  presets: [
    { id: 'slap', name: 'fx-basic.delay.slap', params: { time: 110, feedback: 10, mix: 25, tone: 6000 } },
    { id: 'echo', name: 'fx-basic.delay.echo', params: { time: 375, feedback: 35, mix: 25, tone: 4000 } },
    { id: 'long', name: 'fx-basic.delay.long', params: { time: 700, feedback: 55, mix: 30, tone: 3000 } },
  ],
  // until the echoes are 60 dB down, ten seconds at the most
  tail: (p) => Math.min(10, (p.time! / 1000) * (p.feedback! > 0 ? Math.log(0.001) / Math.log(p.feedback! / 100) : 1)),
  create(ctx, params) {
    const input = ctx.createGain();
    const output = ctx.createGain();
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const line = ctx.createDelay(2.5);
    const tone = ctx.createBiquadFilter();
    const back = ctx.createGain();
    tone.type = 'lowpass';
    input.connect(dry).connect(output);
    input.connect(line).connect(tone).connect(wet).connect(output);
    // each echo again, a little darker
    tone.connect(back).connect(line);
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      k.knob('time', line.delayTime, (v) => v / 1000, p.time!);
      k.knob('feedback', back.gain, (v) => v / 100, p.feedback!);
      k.knob('mix', wet.gain, (v) => v / 100, p.mix!);
      k.knob('mix', dry.gain, (v) => 1 - v / 100, p.mix!);
      k.knob('tone', tone.frequency, (v) => v, p.tone!);
    };
    set(params);
    return effect(input, output, set, [input, output, dry, wet, line, tone, back], k);
  },
};

export const reverb: EffectType = {
  id: 'fx-basic.reverb',
  name: 'fx-basic.reverb.name',
  params: [
    { id: 'size', name: 'fx-basic.reverb.size', automatable: false, min: 0.3, max: 8, step: 0.1, default: 2, unit: 's' },
    { id: 'predelay', name: 'fx-basic.reverb.predelay', min: 0, max: 200, step: 1, default: 10, unit: 'ms' },
    { id: 'mix', name: 'fx-basic.mix', min: 0, max: 100, step: 1, default: 25, unit: '%' },
    { id: 'tone', name: 'fx-basic.tone', min: 1000, max: 16000, step: 100, default: 8000, unit: 'Hz' },
  ],
  presets: [
    { id: 'room', name: 'fx-basic.reverb.room', params: { size: 0.8, predelay: 5, mix: 20, tone: 7000 } },
    { id: 'hall', name: 'fx-basic.reverb.hall', params: { size: 2.5, predelay: 20, mix: 25, tone: 8000 } },
    { id: 'cathedral', name: 'fx-basic.reverb.cathedral', params: { size: 6, predelay: 40, mix: 35, tone: 6000 } },
  ],
  tail: (p) => p.size! + p.predelay! / 1000,
  create(ctx, params) {
    const input = ctx.createGain();
    const output = ctx.createGain();
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const pre = ctx.createDelay(0.5);
    const room = ctx.createConvolver();
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    input.connect(dry).connect(output);
    input.connect(pre).connect(room).connect(tone).connect(wet).connect(output);
    let size = 0;
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      // a new room only when its size changed: the impulse takes a moment to make
      if (p.size !== size) {
        size = p.size!;
        room.buffer = reverbImpulse(ctx, size);
      }
      k.knob('predelay', pre.delayTime, (v) => v / 1000, p.predelay!);
      k.knob('mix', wet.gain, (v) => v / 100, p.mix!);
      k.knob('mix', dry.gain, (v) => 1 - v / 100, p.mix!);
      k.knob('tone', tone.frequency, (v) => v, p.tone!);
    };
    set(params);
    return effect(input, output, set, [input, output, dry, wet, pre, room, tone], k);
  },
};

/** A slow wave that moves knobs (Hz), and how far (its gain): chorus, flanger and phaser share it. */
function lfo(ctx: BaseAudioContext): { osc: OscillatorNode; depth: GainNode } {
  const osc = ctx.createOscillator();
  const depth = ctx.createGain();
  osc.connect(depth);
  osc.start(at(ctx));
  return { osc, depth };
}

/** Dry and wet side by side: `input` → both → `output`, the wet part through `wet`. */
function mixer(ctx: BaseAudioContext) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  input.connect(dry).connect(output);
  wet.connect(output);
  const mix = (percent: number) => {
    follow(wet.gain, percent / 100, ctx);
    follow(dry.gain, 1 - percent / 100, ctx);
  };
  return { input, output, dry, wet, mix };
}

export const chorus: EffectType = {
  id: 'fx-basic.chorus',
  name: 'fx-basic.chorus.name',
  params: [
    { id: 'rate', name: 'fx-basic.rate', min: 0.1, max: 5, step: 0.05, default: 0.8, unit: 'Hz' },
    { id: 'depth', name: 'fx-basic.depth', min: 0, max: 10, step: 0.1, default: 3, unit: 'ms' },
    { id: 'mix', name: 'fx-basic.mix', min: 0, max: 100, step: 1, default: 40, unit: '%' },
  ],
  presets: [
    { id: 'subtle', name: 'fx-basic.chorus.subtle', params: { rate: 0.5, depth: 2, mix: 30 } },
    { id: 'wide', name: 'fx-basic.chorus.wide', params: { rate: 0.8, depth: 4, mix: 45 } },
    { id: 'wobbly', name: 'fx-basic.chorus.wobbly', params: { rate: 3, depth: 6, mix: 50 } },
  ],
  create(ctx, params) {
    const m = mixer(ctx);
    // two voices, the right one moving the other way: wide
    const split = ctx.createChannelSplitter(2);
    const merge = ctx.createChannelMerger(2);
    const [left, right] = [ctx.createDelay(0.05), ctx.createDelay(0.05)];
    const wave = lfo(ctx);
    const invert = ctx.createGain();
    invert.gain.value = -1;
    m.input.connect(split);
    split.connect(left, 0).connect(merge, 0, 0);
    split.connect(right, 1).connect(merge, 0, 1);
    merge.connect(m.wet);
    wave.depth.connect(left.delayTime);
    wave.depth.connect(invert).connect(right.delayTime);
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      k.knob('rate', wave.osc.frequency, (v) => v, p.rate!);
      k.knob('depth', wave.depth.gain, (v) => v / 2000, p.depth!);
      // the voices move around 15 ms behind
      follow(left.delayTime, 0.015, ctx);
      follow(right.delayTime, 0.015, ctx);
      k.knob('mix', m.wet.gain, (v) => v / 100, p.mix!);
      k.knob('mix', m.dry.gain, (v) => 1 - v / 100, p.mix!);
    };
    set(params);
    return {
      ...effect(m.input, m.output, set, [m.input, m.output, m.dry, m.wet, split, merge, left, right, wave.depth, invert], k),
      dispose: () => {
        wave.osc.stop();
        [m.input, m.output, m.dry, m.wet, split, merge, left, right, wave.depth, invert].forEach((n) => n.disconnect());
      },
    };
  },
};

export const flanger: EffectType = {
  id: 'fx-basic.flanger',
  name: 'fx-basic.flanger.name',
  params: [
    { id: 'rate', name: 'fx-basic.rate', min: 0.05, max: 5, step: 0.05, default: 0.3, unit: 'Hz' },
    { id: 'depth', name: 'fx-basic.depth', min: 0, max: 5, step: 0.1, default: 2, unit: 'ms' },
    { id: 'feedback', name: 'fx-basic.delay.feedback', min: 0, max: 90, step: 1, default: 50, unit: '%' },
    { id: 'mix', name: 'fx-basic.mix', min: 0, max: 100, step: 1, default: 50, unit: '%' },
  ],
  presets: [
    { id: 'jet', name: 'fx-basic.flanger.jet', params: { rate: 0.2, depth: 3, feedback: 70, mix: 50 } },
    { id: 'gentle', name: 'fx-basic.flanger.gentle', params: { rate: 0.4, depth: 1.5, feedback: 30, mix: 40 } },
  ],
  create(ctx, params) {
    const m = mixer(ctx);
    const line = ctx.createDelay(0.02);
    const back = ctx.createGain();
    const wave = lfo(ctx);
    m.input.connect(line).connect(m.wet);
    line.connect(back).connect(line);
    wave.depth.connect(line.delayTime);
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      k.knob('rate', wave.osc.frequency, (v) => v, p.rate!);
      k.knob('depth', wave.depth.gain, (v) => v / 2000, p.depth!);
      // sweeps from 1 ms on, never through zero
      k.knob('depth', line.delayTime, (v) => 0.001 + v / 2000, p.depth!);
      k.knob('feedback', back.gain, (v) => v / 100, p.feedback!);
      k.knob('mix', m.wet.gain, (v) => v / 100, p.mix!);
      k.knob('mix', m.dry.gain, (v) => 1 - v / 100, p.mix!);
    };
    set(params);
    const nodes = [m.input, m.output, m.dry, m.wet, line, back, wave.depth];
    return { ...effect(m.input, m.output, set, nodes, k), dispose: () => (wave.osc.stop(), nodes.forEach((n) => n.disconnect())) };
  },
};

export const phaser: EffectType = {
  id: 'fx-basic.phaser',
  name: 'fx-basic.phaser.name',
  params: [
    { id: 'rate', name: 'fx-basic.rate', min: 0.05, max: 5, step: 0.05, default: 0.5, unit: 'Hz' },
    { id: 'centre', name: 'fx-basic.phaser.centre', automatable: false, min: 200, max: 3000, step: 10, default: 800, unit: 'Hz' },
    { id: 'depth', name: 'fx-basic.phaser.depth', automatable: false, min: 0, max: 100, step: 1, default: 70, unit: '%' },
    { id: 'mix', name: 'fx-basic.mix', min: 0, max: 100, step: 1, default: 50, unit: '%' },
  ],
  presets: [
    { id: 'slow', name: 'fx-basic.phaser.slow', params: { rate: 0.3, centre: 700, depth: 70, mix: 50 } },
    { id: 'fast', name: 'fx-basic.phaser.fast', params: { rate: 2.5, centre: 1000, depth: 60, mix: 50 } },
  ],
  create(ctx, params) {
    const m = mixer(ctx);
    const wave = lfo(ctx);
    // six allpass stages moved together: the notches that sweep
    const stages = Array.from({ length: 6 }, () => {
      const f = ctx.createBiquadFilter();
      f.type = 'allpass';
      f.Q.value = 0.7;
      wave.depth.connect(f.frequency);
      return f;
    });
    stages.reduce<AudioNode>((from, f) => from.connect(f), m.input).connect(m.wet);
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      k.knob('rate', wave.osc.frequency, (v) => v, p.rate!);
      stages.forEach((f) => follow(f.frequency, p.centre!, ctx));
      follow(wave.depth.gain, ((p.centre! * p.depth!) / 100) * 0.9, ctx);
      k.knob('mix', m.wet.gain, (v) => v / 100, p.mix!);
      k.knob('mix', m.dry.gain, (v) => 1 - v / 100, p.mix!);
    };
    set(params);
    const nodes = [m.input, m.output, m.dry, m.wet, wave.depth, ...stages];
    return { ...effect(m.input, m.output, set, nodes, k), dispose: () => (wave.osc.stop(), nodes.forEach((n) => n.disconnect())) };
  },
};

export const distortion: EffectType = {
  id: 'fx-basic.distortion',
  name: 'fx-basic.distortion.name',
  params: [
    { id: 'drive', name: 'fx-basic.distortion.drive', automatable: false, min: 0, max: 40, step: 0.5, default: 18, unit: 'dB' },
    { id: 'tone', name: 'fx-basic.tone', min: 500, max: 12000, step: 100, default: 4000, unit: 'Hz' },
    { id: 'level', name: 'fx-basic.level', min: -24, max: 6, step: 0.5, default: -6, unit: 'dB' },
  ],
  presets: [
    { id: 'warm', name: 'fx-basic.distortion.warm', params: { drive: 8, tone: 5000, level: -2 } },
    { id: 'fuzz', name: 'fx-basic.distortion.fuzz', params: { drive: 34, tone: 3000, level: -10 } },
  ],
  create(ctx, params) {
    const shaper = ctx.createWaveShaper();
    const tone = ctx.createBiquadFilter();
    const level = ctx.createGain();
    // four times over: the harsh tones a clipped sound makes above what can be heard do not fold back down
    shaper.oversample = '4x';
    tone.type = 'lowpass';
    shaper.connect(tone).connect(level);
    let drive: number | undefined;
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      if (p.drive !== drive) {
        drive = p.drive!;
        shaper.curve = driveCurve(drive);
      }
      k.knob('tone', tone.frequency, (v) => v, p.tone!);
      k.knob('level', level.gain, (v) => gain(v), p.level!);
    };
    set(params);
    return effect(shaper, level, set, [shaper, tone, level], k);
  },
};

export const amp: EffectType = {
  id: 'fx-basic.amp',
  name: 'fx-basic.amp.name',
  params: [
    { id: 'gain', name: 'fx-basic.amp.gain', automatable: false, min: 0, max: 40, step: 0.5, default: 12, unit: 'dB' },
    { id: 'bass', name: 'fx-basic.eq.low', min: -12, max: 12, step: 0.5, default: 0, unit: 'dB' },
    { id: 'mid', name: 'fx-basic.eq.mid', min: -12, max: 12, step: 0.5, default: 0, unit: 'dB' },
    { id: 'treble', name: 'fx-basic.eq.high', min: -12, max: 12, step: 0.5, default: 0, unit: 'dB' },
    { id: 'level', name: 'fx-basic.level', min: -24, max: 6, step: 0.5, default: -6, unit: 'dB' },
  ],
  presets: [
    { id: 'clean', name: 'fx-basic.amp.clean', params: { gain: 2, bass: 1, mid: 0, treble: 2, level: 0 } },
    { id: 'crunch', name: 'fx-basic.amp.crunch', params: { gain: 14, bass: 2, mid: 2, treble: 1, level: -6 } },
    { id: 'rock', name: 'fx-basic.amp.rock', params: { gain: 24, bass: 3, mid: 4, treble: 2, level: -10 } },
    { id: 'metal', name: 'fx-basic.amp.metal', params: { gain: 36, bass: 5, mid: -5, treble: 4, level: -12 } },
  ],
  create(ctx, params) {
    const tight = ctx.createBiquadFilter();
    const shaper = ctx.createWaveShaper();
    const [bass, mid, treble] = [ctx.createBiquadFilter(), ctx.createBiquadFilter(), ctx.createBiquadFilter()];
    const level = ctx.createGain();
    // the box (cabinet): a guitar speaker carries no deep bass and nothing above ~5 kHz, and booms a little at 120 Hz
    const [cabLow, cabHigh, cabHigh2, cabBody] = [
      ctx.createBiquadFilter(),
      ctx.createBiquadFilter(),
      ctx.createBiquadFilter(),
      ctx.createBiquadFilter(),
    ];
    tight.type = 'highpass';
    tight.frequency.value = 90;
    shaper.oversample = '4x';
    bass.type = 'lowshelf';
    bass.frequency.value = 150;
    mid.type = 'peaking';
    mid.frequency.value = 700;
    mid.Q.value = 0.8;
    treble.type = 'highshelf';
    treble.frequency.value = 2500;
    cabLow.type = 'highpass';
    cabLow.frequency.value = 75;
    cabHigh.type = 'lowpass';
    cabHigh2.type = 'lowpass';
    cabHigh.frequency.value = cabHigh2.frequency.value = 5000;
    cabBody.type = 'peaking';
    cabBody.frequency.value = 120;
    cabBody.gain.value = 3;
    const chain = [tight, shaper, bass, mid, treble, cabLow, cabHigh, cabHigh2, cabBody, level];
    chain.slice(1).reduce<AudioNode>((from, to) => from.connect(to), tight);
    let drive: number | undefined;
    const k = knobs(ctx);
    const set = (p: Params, automated?: ReadonlySet<string>) => {
      k.hold(automated);
      if (p.gain !== drive) {
        drive = p.gain!;
        // a valve clips the two halves of a wave a little differently
        shaper.curve = driveCurve(drive, 0.1);
      }
      k.knob('bass', bass.gain, (v) => v, p.bass!);
      k.knob('mid', mid.gain, (v) => v, p.mid!);
      k.knob('treble', treble.gain, (v) => v, p.treble!);
      k.knob('level', level.gain, (v) => gain(v), p.level!);
    };
    set(params);
    return effect(tight, level, set, chain, k);
  },
};

export const EFFECTS = [eq, compressor, limiter, gate, duck, delay, reverb, chorus, flanger, phaser, distortion, amp];
