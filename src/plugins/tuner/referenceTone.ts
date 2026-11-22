import type { ServiceMap } from '@/plugin-api';
import { renderPluck } from './pluck';
import { chooseSample, loadSample } from './sampleBank';
import { voiceOf } from './voices';

type AudioEngine = ServiceMap['audio']['engine'];

const SAMPLE_SECONDS = 3;

/**
 * Plays the string as it sounds on the instrument: a recording of that instrument where there is one,
 * otherwise a computed pluck coloured by the instrument's body. If a recording cannot be loaded (offline),
 * the computed pluck plays instead, so a tap always makes a sound.
 */
export async function playReferenceTone(engine: AudioEngine, frequency: number, instrument: string, string = 0): Promise<void> {
  const sample = chooseSample(instrument, frequency);
  if (sample) {
    try {
      playSample(engine, await loadSample(engine.context, sample.url), sample.rate);
      return;
    } catch {
      // fall through to the computed pluck
    }
  }
  playPluck(engine, frequency, instrument, string);
}

function playSample(engine: AudioEngine, buffer: AudioBuffer, rate: number): void {
  const ctx = engine.context;
  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const fade = ctx.createGain();
  fade.gain.setValueAtTime(0.9, now);
  fade.gain.setTargetAtTime(0, now + SAMPLE_SECONDS - 0.5, 0.15);
  source.connect(fade).connect(engine.master);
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
  const output = ctx.createGain();
  output.gain.value = 0.7;
  const chain = voice.body.reduce<AudioNode>((previous, resonance) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.value = resonance.frequency;
    filter.Q.value = resonance.q;
    filter.gain.value = resonance.gain;
    return previous.connect(filter);
  }, source);
  chain.connect(output).connect(engine.master);
  source.start();
}
