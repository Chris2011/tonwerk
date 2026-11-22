import type { ServiceMap } from '@/plugin-api';
import { renderPluck } from './pluck';
import { voiceOf } from './voices';

type AudioEngine = ServiceMap['audio']['engine'];

/**
 * Plays the string as it sounds on the instrument: a computed pluck, coloured by the instrument's body
 * resonances, through the master bus. `string` varies the pluck a little from string to string.
 */
export function playReferenceTone(engine: AudioEngine, frequency: number, instrument: string, string = 0): void {
  const ctx = engine.context;
  const voice = voiceOf(instrument);
  const samples = renderPluck(frequency, ctx.sampleRate, voice, voice.decay, string + 1);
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
