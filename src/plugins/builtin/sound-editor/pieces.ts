/** A stretch of a recording in the audio store, or of silence. Cutting only changes the list: no sample is touched. */
export interface Piece {
  /** None: silence. */
  sourceId?: string;
  /** Where in the recording it begins, in frames. */
  offset: number;
  length: number;
}

/** The sound being edited: one after the other, pieces of recordings on this device. */
export interface EditedSound {
  name: string;
  sampleRate: number;
  channels: number;
  pieces: readonly Piece[];
}

export const lengthOf = (pieces: readonly Piece[]): number => pieces.reduce((sum, p) => sum + p.length, 0);

/** The pieces with the frame each begins at. */
export function placed(pieces: readonly Piece[]): { piece: Piece; at: number }[] {
  let next = 0;
  return pieces.map((piece) => {
    const at = next;
    next += piece.length;
    return { piece, at };
  });
}

/** Only what lies from frame `from` up to `to`. */
export function slice(pieces: readonly Piece[], from: number, to: number): Piece[] {
  return placed(pieces).flatMap(({ piece, at }) => {
    const start = Math.max(from, at);
    const end = Math.min(to, at + piece.length);
    return end > start ? [{ ...piece, offset: piece.offset + start - at, length: end - start }] : [];
  });
}

/** `from` to `to` taken out, and `instead` put there. */
export function replace(pieces: readonly Piece[], from: number, to: number, instead: readonly Piece[] = []): Piece[] {
  return [...slice(pieces, 0, from), ...instead, ...slice(pieces, to, Infinity)];
}

/** Reads a part of a recording, one array a channel. */
export type ReadSource = (id: string, start: number, count: number) => Promise<Float32Array[]>;

/** The samples from frame `from` on, one array a channel; a mono recording sounds on both sides of a stereo one. */
export async function readPieces(
  pieces: readonly Piece[],
  channels: number,
  from: number,
  count: number,
  read: ReadSource,
): Promise<Float32Array<ArrayBuffer>[]> {
  const out = Array.from({ length: channels }, () => new Float32Array(count));
  let at = 0;
  for (const { sourceId, offset, length } of slice(pieces, from, from + count)) {
    if (sourceId) {
      const samples = await read(sourceId, offset, length);
      out.forEach((channel, c) => channel.set(samples[c] ?? samples[0]!, at));
    }
    at += length;
  }
  return out;
}

/**
 * The place nearest to `middle` where the sound goes up through zero: cut only there, two pieces meet without a click.
 * `middle` itself when there is none.
 */
export function zeroCrossing(channels: readonly Float32Array[], middle: number): number {
  const at = (i: number) => channels.reduce((sum, channel) => sum + channel[i]!, 0);
  const length = channels[0]?.length ?? 0;
  for (let far = 0; far < length; far++) {
    for (const i of [middle - far, middle + far]) {
      if (i > 0 && i < length && at(i - 1) <= 0 && at(i) >= 0) {
        return i;
      }
    }
  }
  return middle;
}
