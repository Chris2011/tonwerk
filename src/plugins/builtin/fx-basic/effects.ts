import type { Effect, EffectType } from '@/plugin-api';
import { reverbImpulse } from './impulse';
// Vite query import (the bundled worklet's URL); the linter cannot resolve it.
// oxlint-disable-next-line import/default
import gateUrl from './gate.worklet.ts?worker&url';

type Params = Readonly<Record<string, number>>;
const at = (ctx: BaseAudioContext) => ctx.currentTime;
/** Knobs follow this fast (seconds): no crackle while one is turned. */
const FOLLOW_S = 0.02;
const follow = (param: AudioParam, value: number, ctx: BaseAudioContext) =>
  ctx.currentTime === 0 ? (param.value = value) : param.setTargetAtTime(value, at(ctx), FOLLOW_S);
const gain = (db: number) => 10 ** (db / 20);

/** An effect around nodes from `input` to `output`. */
function effect(input: AudioNode, output: AudioNode, set: (p: Params) => void, nodes: AudioNode[]): Effect {
  return { input, output, set, dispose: () => nodes.forEach((n) => n.disconnect()) };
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
    const set = (p: Params) => {
      follow(low.gain, p.low!, ctx);
      follow(mid.gain, p.mid!, ctx);
      follow(mid.frequency, p.midFreq!, ctx);
      follow(high.gain, p.high!, ctx);
    };
    set(params);
    return effect(low, high, set, [low, mid, high]);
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
    const set = (p: Params) => {
      follow(comp.threshold, p.threshold!, ctx);
      follow(comp.ratio, p.ratio!, ctx);
      follow(comp.attack, p.attack! / 1000, ctx);
      follow(comp.release, p.release! / 1000, ctx);
      follow(makeup.gain, gain(p.makeup!), ctx);
    };
    set(params);
    return effect(comp, makeup, set, [comp, makeup]);
  },
};

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();
const loadGate = (ctx: BaseAudioContext) => {
  let loading = loaded.get(ctx);
  if (!loading) {
    loading = ctx.audioWorklet.addModule(gateUrl);
    loaded.set(ctx, loading);
  }
  return loading;
};

export const gate: EffectType = {
  id: 'fx-basic.gate',
  name: 'fx-basic.gate.name',
  params: [
    { id: 'threshold', name: 'fx-basic.gate.threshold', min: -80, max: 0, step: 1, default: -45, unit: 'dB' },
    { id: 'floor', name: 'fx-basic.gate.floor', min: -80, max: 0, step: 1, default: -60, unit: 'dB' },
    { id: 'attack', name: 'fx-basic.gate.attack', min: 0.5, max: 50, step: 0.5, default: 2, unit: 'ms' },
    { id: 'hold', name: 'fx-basic.gate.hold', min: 0, max: 500, step: 5, default: 30, unit: 'ms' },
    { id: 'release', name: 'fx-basic.gate.release', min: 10, max: 1000, step: 10, default: 120, unit: 'ms' },
  ],
  presets: [
    { id: 'light', name: 'fx-basic.gate.light', params: { threshold: -55, floor: -20, attack: 2, hold: 50, release: 200 } },
    { id: 'strict', name: 'fx-basic.gate.strict', params: { threshold: -40, floor: -80, attack: 1, hold: 20, release: 80 } },
  ],
  prepare: loadGate,
  create(ctx, params) {
    const input = ctx.createGain();
    const output = ctx.createGain();
    let current = params;
    let node: AudioWorkletNode | undefined;
    let gone = false;
    // until the worklet is there the sound passes untouched; an export waits for it (`prepare`)
    input.connect(output);
    void loadGate(ctx).then(() => {
      if (gone) {
        return;
      }
      node = new AudioWorkletNode(ctx, 'tonwerk-gate', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      // MessagePort.postMessage has no target origin; the rule is meant for window.postMessage.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      node.port.postMessage(current);
      input.disconnect();
      input.connect(node).connect(output);
    });
    return {
      input,
      output,
      set(p) {
        current = p;
        // oxlint-disable-next-line unicorn/require-post-message-target-origin
        node?.port.postMessage(p);
      },
      dispose() {
        gone = true;
        [input, output, node].forEach((n) => n?.disconnect());
      },
    };
  },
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
    const set = (p: Params) => {
      follow(line.delayTime, p.time! / 1000, ctx);
      follow(back.gain, p.feedback! / 100, ctx);
      follow(wet.gain, p.mix! / 100, ctx);
      follow(dry.gain, 1 - p.mix! / 100, ctx);
      follow(tone.frequency, p.tone!, ctx);
    };
    set(params);
    return effect(input, output, set, [input, output, dry, wet, line, tone, back]);
  },
};

export const reverb: EffectType = {
  id: 'fx-basic.reverb',
  name: 'fx-basic.reverb.name',
  params: [
    { id: 'size', name: 'fx-basic.reverb.size', min: 0.3, max: 8, step: 0.1, default: 2, unit: 's' },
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
    const set = (p: Params) => {
      // a new room only when its size changed: the impulse takes a moment to make
      if (p.size !== size) {
        size = p.size!;
        room.buffer = reverbImpulse(ctx, size);
      }
      follow(pre.delayTime, p.predelay! / 1000, ctx);
      follow(wet.gain, p.mix! / 100, ctx);
      follow(dry.gain, 1 - p.mix! / 100, ctx);
      follow(tone.frequency, p.tone!, ctx);
    };
    set(params);
    return effect(input, output, set, [input, output, dry, wet, pre, room, tone]);
  },
};

export const EFFECTS = [eq, compressor, gate, delay, reverb];
