import { placed, type Piece } from './pieces';

const FULL = 32767;

/** The waveform of a part of the sound in `columns` columns – low, high, low, high … – from the stored peaks of its recordings. */
export function fromPeaks(
  pieces: readonly Piece[],
  peaksOf: (sourceId: string) => Int16Array | undefined,
  { from, length, columns, framesPerPeak }: { from: number; length: number; columns: number; framesPerPeak: number },
): Int16Array {
  const out = new Int16Array(columns * 2);
  const step = length / columns;
  for (const { piece, at } of placed(pieces)) {
    const peaks = piece.sourceId && peaksOf(piece.sourceId);
    if (!peaks) {
      continue;
    }
    const last = Math.min(columns, Math.ceil((at + piece.length - from) / step));
    for (let x = Math.max(0, Math.floor((at - from) / step)); x < last; x++) {
      const start = Math.max(at, from + x * step) - at + piece.offset;
      const end = Math.min(at + piece.length, from + (x + 1) * step) - at + piece.offset;
      const first = Math.floor(start / framesPerPeak);
      for (let i = first; i < Math.max(first + 1, Math.ceil(end / framesPerPeak)) && i * 2 + 1 < peaks.length; i++) {
        out[x * 2] = Math.min(out[x * 2]!, peaks[i * 2]!);
        out[x * 2 + 1] = Math.max(out[x * 2 + 1]!, peaks[i * 2 + 1]!);
      }
    }
  }
  return out;
}

/** The same from the samples themselves, for a close look. */
export function fromSamples(channels: readonly Float32Array[], columns: number): Int16Array {
  const out = new Int16Array(columns * 2);
  const length = channels[0]?.length ?? 0;
  for (let x = 0; x < columns; x++) {
    const first = Math.floor((x * length) / columns);
    for (let i = first; i < Math.max(first + 1, Math.floor(((x + 1) * length) / columns)) && i < length; i++) {
      for (const channel of channels) {
        const v = Math.max(-1, Math.min(1, channel[i]!)) * FULL;
        out[x * 2] = Math.min(out[x * 2]!, v);
        out[x * 2 + 1] = Math.max(out[x * 2 + 1]!, v);
      }
    }
  }
  return out;
}
