import { pitchShift, stretch } from '@/plugin-api';
import type { AudacityProject, Clip, Sequence } from './readProject';

/** Samples of a channel read and written at a time. */
const CHUNK = 1 << 18;
/** Audacity goes no further down between two points. */
const QUIETEST = 1e-7;

/** What of a clip is heard, in samples of its sequence. */
export function heard(clip: Clip, rate: number): { from: number; to: number } {
  const length = Math.max(0, ...clip.channels.map((c) => c.length));
  const at = (seconds: number) => Math.round((seconds / clip.stretch) * rate);
  const from = Math.min(length, at(clip.trimLeft));
  return { from, to: Math.max(from, length - at(clip.trimRight)) };
}

/** Whether a clip plays its recorded samples as they are – then clips cut from one recording share it. */
export const isPlain = (clip: Clip): boolean =>
  Math.abs(clip.stretch - 1) < 1e-6 && clip.semitones === 0 && clip.envelope.every((p) => Math.abs(p.value - 1) < 1e-6);

/** The volume at each time asked for, in rising order: evenly in dB between two points, held before and after them. */
export function envelopeAt(points: Clip['envelope']): (t: number) => number {
  let i = 0;
  return (t) => {
    while (i < points.length && points[i]!.t <= t) {
      i++;
    }
    const [before, after] = [points[i - 1], points[i]];
    if (!before || !after) {
      return (before ?? after)?.value ?? 1;
    }
    const [a, b] = [Math.max(QUIETEST, before.value), Math.max(QUIETEST, after.value)];
    return a * (b / a) ** ((t - before.t) / (after.t - before.t));
  };
}

/** Reads a sequence from front to back; the block read last is kept, since two reads often share it. */
export function sequenceReader(sequence: Sequence, block: AudacityProject['block']) {
  const blocks = sequence.blocks.filter((b) => b.id > 0).sort((a, b) => a.start - b.start);
  let kept: { id: number; samples: Float32Array } | undefined;
  return async (from: number, count: number): Promise<Float32Array> => {
    const out = new Float32Array(count);
    for (const [i, { start, id }] of blocks.entries()) {
      const end = blocks[i + 1]?.start ?? sequence.length;
      if (end <= from || start >= from + count) {
        continue;
      }
      if (kept?.id !== id) {
        kept = { id, samples: await block(id) };
      }
      const skip = Math.max(0, from - start);
      out.set(kept.samples.subarray(skip, Math.min(end, from + count) - start), start + skip - from);
    }
    return out;
  };
}

/**
 * The samples of a clip's recording in chunks, one array a channel. A plain clip: all of it, so that its ends can be
 * pulled out again; any other: what is heard, with its volume, length and pitch worked in. `gains`: one a channel.
 */
export async function* soundOf(
  clip: Clip,
  rate: number,
  gains: readonly number[],
  block: AudacityProject['block'],
): AsyncGenerator<Float32Array[]> {
  const plain = isPlain(clip);
  const { from, to } = plain ? { from: 0, to: Math.max(0, ...clip.channels.map((c) => c.length)) } : heard(clip, rate);
  const readers = clip.channels.map((c) => sequenceReader(c, block));
  const volume = envelopeAt(clip.envelope);
  const chunk = clip.stretch === 1 && clip.semitones === 0 ? CHUNK : Math.max(1, to - from);
  let written = 0;
  for (let at = from; at < to; at += chunk) {
    let channels = await Promise.all(readers.map((read) => read(at, Math.min(chunk, to - at))));
    if (Math.abs(clip.stretch - 1) >= 1e-6) {
      channels = channels.map((c) => stretch(c, clip.stretch, rate));
    }
    if (clip.semitones) {
      channels = channels.map((c) => pitchShift(c, clip.semitones, rate));
    }
    if (!plain || gains.some((gain) => gain !== 1)) {
      for (let i = 0; i < channels[0]!.length; i++) {
        const v = plain ? 1 : volume(clip.trimLeft + (written + i) / rate);
        channels.forEach((c, k) => (c[i]! *= v * gains[k]!));
      }
    }
    written += channels[0]!.length;
    yield channels;
  }
}
