import { createOnsetDetector, snapTick, type Grid, type Timeline } from '@/plugin-api';

/** A piece of a clip: where it lies in the clip (frames) and the tick it goes to. */
export interface Slice {
  offset: number;
  length: number;
  tick: number;
}

/** Where the notes of some audio begin (frames): every attack the onset detector hears, and the very start. */
export function attacksOf(channels: readonly Float32Array[], rate: number, sensitivity = 1.5): number[] {
  const frames = channels[0]?.length ?? 0;
  const mono = new Float32Array(frames);
  channels.forEach((c) => c.forEach((v, i) => (mono[i]! += v / channels.length)));
  // windows of about 21 ms, as the detector is tuned for (1024 at 48 kHz)
  const frameSize = 2 ** Math.round(Math.log2(rate * 0.021));
  const found = createOnsetDetector(rate, { sensitivity, frameSize, hop: frameSize / 4 })
    .push(mono)
    .map((onset) => Math.max(0, onset.sample));
  return [0, ...found.filter((at) => at > 0 && at < frames)];
}

/**
 * A clip cut at its attacks, each piece on the nearest line of the grid. A piece ends where the next one now begins,
 * so nothing sounds twice; `startMs`: where the clip begins in the song.
 */
export function slicesOf(
  attacks: readonly number[],
  frames: number,
  rate: number,
  startMs: number,
  grid: Grid,
  timeline: Timeline,
): Slice[] {
  const ticks = attacks.map((at) => snapTick(timeline.tick(startMs + (at / rate) * 1000), grid, timeline));
  return attacks.flatMap((offset, i) => {
    const end = attacks[i + 1] ?? frames;
    const next = ticks[i + 1];
    // up to where the next piece begins now, in frames of this one
    const room = next === undefined ? Infinity : Math.round(((timeline.ms(next) - timeline.ms(ticks[i]!)) / 1000) * rate);
    const length = Math.min(end - offset, room);
    return length > 0 ? [{ offset, length, tick: ticks[i]! }] : [];
  });
}
