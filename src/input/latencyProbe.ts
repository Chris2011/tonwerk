import type { AudioEngine } from '@/audio/audioEngine';
import { AppError } from '@/shared/errors';
import type { MicrophoneInput } from './audioInput';
import { clickTemplate, measureLatency } from './latency';
import { tapNode, type TapBlock } from './tap';

const CLICKS = 8;
/** Clicks are further apart than the longest delay searched (latency.ts), so echoes never overlap. */
const SPACING_S = 0.6;
const LEAD_S = 0.3;
const TAIL_S = 0.7;

/**
 * Measures the round trip speaker → room → microphone: plays clicks through the master bus, records the raw
 * microphone with a worklet that stamps each block with its audio frame, and finds the clicks in the recording.
 * Call it from a click handler (audio and microphone need a user gesture). Throws `input.latencyNotHeard`
 * when the microphone did not hear the clicks.
 */
export async function probeLatency(engine: AudioEngine, input: MicrophoneInput, recorderUrl: string): Promise<number> {
  await engine.resume();
  const ctx = engine.context;
  const mic = await input.acquire();
  try {
    const blocks: TapBlock[] = [];
    const tap = await tapNode(mic.source, recorderUrl, (block) => blocks.push(block));

    // The clicks, scheduled on the audio clock.
    const template = clickTemplate(ctx.sampleRate);
    const click = ctx.createBuffer(1, template.length, ctx.sampleRate);
    click.copyToChannel(new Float32Array(template.map((v) => 0.8 * v)), 0);
    const first = ctx.currentTime + LEAD_S;
    const times = Array.from({ length: CLICKS }, (_, k) => first + k * SPACING_S);
    for (const time of times) {
      const source = ctx.createBufferSource();
      source.buffer = click;
      source.connect(engine.master);
      source.start(time);
    }

    await new Promise((resolve) => setTimeout(resolve, (LEAD_S + CLICKS * SPACING_S + TAIL_S) * 1000));
    tap.dispose();

    if (!blocks.length) {
      throw new AppError('input.latencyNotHeard', 'Nothing was recorded');
    }
    const start = blocks[0]!.frame;
    const recording = new Float32Array(blocks.at(-1)!.frame + blocks.at(-1)!.samples.length - start);
    blocks.forEach((b) => recording.set(b.samples, b.frame - start));
    const ms = measureLatency(
      recording,
      ctx.sampleRate,
      times.map((t) => Math.round(t * ctx.sampleRate) - start),
    );
    if (ms === null) {
      throw new AppError('input.latencyNotHeard', 'The microphone did not hear the clicks');
    }
    return Math.round(ms);
  } finally {
    mic.dispose();
  }
}
