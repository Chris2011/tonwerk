import { levelGain, type ServiceMap } from '@/plugin-api';
import { renderPluck } from './pluck';
import { voiceOf } from './voices';

type AudioEngine = ServiceMap['audio']['engine'];
type Sounds = ServiceMap['sounds'];

/** Tuner instruments with recordings (in the `sounds` plugin) → the recorded instrument. */
export const RECORDED: Record<string, Parameters<Sounds['play']>[0]> = {
  'guitar-6': 'guitar',
  'guitar-7': 'guitar',
  'guitar-12': 'guitar',
  ukulele: 'ukulele',
  'bass-4': 'bass',
  'bass-5': 'bass',
  'banjo-4': 'banjo',
  'banjo-5': 'banjo',
};

/** How long a recorded string rings. */
const SAMPLE_SECONDS = 3;
/** Computed plucks start with a short burst the limiter may catch: levelled by their average, a higher limit. */
const PLUCK_PEAK_LIMIT = 1.4;

/**
 * Plays the string as it sounds on the instrument: a recording of that instrument (the `sounds` plugin) where
 * there is one, otherwise a computed pluck coloured by the instrument's body. If the recording cannot play
 * (offline, or the sounds plugin is switched off) the pluck plays instead, so a tap always makes a sound.
 * Resolves with how long the tone sounds (seconds), so the tuner can stop listening meanwhile.
 */
export async function playReferenceTone(
  engine: AudioEngine,
  sounds: Sounds | null,
  midi: number,
  a4: number,
  instrument: string,
  string = 0,
): Promise<number> {
  const recorded = RECORDED[instrument];
  if (sounds && recorded && (await sounds.play(recorded, midi, { a4, duration: SAMPLE_SECONDS - 0.5, fallback: false }))) {
    return SAMPLE_SECONDS;
  }
  playPluck(engine, a4 * 2 ** ((midi - 69) / 12), instrument, string);
  return voiceOf(instrument).decay;
}

/** Level, then a fast limiter as a safety net (body resonances can add a few dB), then the master bus. */
function toMaster(engine: AudioEngine, input: AudioNode, gain: number): void {
  const ctx = engine.context;
  const level = new GainNode(ctx, { gain });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
  input.connect(level).connect(limiter).connect(engine.master);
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
