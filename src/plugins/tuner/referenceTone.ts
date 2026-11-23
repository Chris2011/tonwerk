import type { ServiceMap } from '@/plugin-api';
import { levelGain, PLUCK_PEAK_LIMIT } from './loudness';
import { renderPluck } from './pluck';
import { chooseSample, loadSample } from './sampleBank';
import { voiceOf } from './voices';

type AudioEngine = ServiceMap['audio']['engine'];

const SAMPLE_SECONDS = 3;
/** Loudness per decoded recording, measured once. */
const sampleGains = new WeakMap<AudioBuffer, number>();

/**
 * Plays the string as it sounds on the instrument: a recording of that instrument where there is one,
 * otherwise a computed pluck coloured by the instrument's body. If a recording cannot be loaded (offline),
 * the computed pluck plays instead, so a tap always makes a sound. All tones are levelled to the same loudness.
 * Resolves with how long the tone sounds (seconds), so the tuner can stop listening meanwhile.
 */
export async function playReferenceTone(engine: AudioEngine, frequency: number, instrument: string, string = 0): Promise<number> {
  const sample = chooseSample(instrument, frequency);
  if (sample) {
    try {
      playSample(engine, await loadSample(engine.context, sample.url), sample.rate);
      return SAMPLE_SECONDS;
    } catch {
      // fall through to the computed pluck
    }
  }
  playPluck(engine, frequency, instrument, string);
  return voiceOf(instrument).decay;
}

/** Level, then a fast limiter as a safety net (body resonances can add a few dB), then the master bus. */
function toMaster(engine: AudioEngine, input: AudioNode, gain: number): GainNode {
  const ctx = engine.context;
  const level = ctx.createGain();
  level.gain.value = gain;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  input.connect(level).connect(limiter).connect(engine.master);
  return level;
}

function playSample(engine: AudioEngine, buffer: AudioBuffer, rate: number): void {
  const ctx = engine.context;
  const now = ctx.currentTime;
  let gain = sampleGains.get(buffer);
  if (gain === undefined) {
    gain = levelGain(buffer.getChannelData(0), buffer.sampleRate);
    sampleGains.set(buffer, gain);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const level = toMaster(engine, source, gain);
  level.gain.setTargetAtTime(0, now + SAMPLE_SECONDS - 0.5, 0.15);
  source.start(now);
  source.stop(now + SAMPLE_SECONDS);
}

function playPluck(engine: AudioEngine, frequency: number, instrument: string, string: number): void {
  const ctx = engine.context;
  const voice = voiceOf(instrument);
  const half = (voice.chorusCents ?? 0) / 2;
  const pair = [-half, half].map((cents, i) =>
    renderPluck(frequency * 2 ** (cents / 1200), ctx.sampleRate, voice, voice.decay, string + 1 + 7 * i),
  );
  const samples = pair[0]!.map((v, i) => (v + pair[1]![i]!) / 2);
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.copyToChannel(samples, 0);

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const chain = voice.body.reduce<AudioNode>((previous, resonance) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.value = resonance.frequency;
    filter.Q.value = resonance.q;
    filter.gain.value = resonance.gain;
    return previous.connect(filter);
  }, source);
  toMaster(engine, chain, levelGain(samples, ctx.sampleRate, PLUCK_PEAK_LIMIT));
  source.start();
}
