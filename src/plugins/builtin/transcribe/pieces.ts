/** The sound the model hears: mono, at this many samples a second. */
export const RATE = 22_050;
/** Samples of a frame, the model's step in time (11.6 ms). */
export const HOP = 256;
/** Piano keys, from the A with MIDI number 21. */
export const KEYS = 88;
export const LOWEST = 21;
/** Samples the model hears at once, and the frames it gives for them. */
export const PIECE = 43_844;
const FRAMES = 172;
/** Frames at both ends of a piece that lack what sounds before or after: the piece beside has them. */
const EDGE = 15;
/** Frames used of a piece. */
export const KEPT = FRAMES - 2 * EDGE;

/** How sure the model is, 0 … 1, for each frame (a row) and key: that a note sounds, that one begins. */
export interface Activity {
  frames: number;
  sounding: Float32Array<ArrayBuffer>;
  begun: Float32Array<ArrayBuffer>;
  /** How loud each frame is: the middle of its samples (RMS). */
  loud: Float32Array<ArrayBuffer>;
}

/** A sound cut into pieces that overlap, each begun so that its used frames follow on those of the one before. */
export function piecesOf(samples: Float32Array): Float32Array[] {
  const step = KEPT * HOP;
  return Array.from({ length: Math.ceil(samples.length / step) }, (_, i) => {
    const from = i * step - EDGE * HOP;
    const piece = new Float32Array(PIECE);
    piece.set(samples.subarray(Math.max(0, from), from + PIECE), Math.max(0, -from));
    return piece;
  });
}

export function loudnessOf(samples: Float32Array, frames: number): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: frames }, (_, f) => {
    let sum = 0;
    for (let i = f * HOP; i < (f + 1) * HOP; i++) {
      sum += (samples[i] ?? 0) ** 2;
    }
    return Math.sqrt(sum / HOP);
  });
}

/** The used frames of all pieces in a row. */
export function joinFrames(pieces: readonly Float32Array[], frames: number): Float32Array<ArrayBuffer> {
  const all = new Float32Array(frames * KEYS);
  pieces.forEach((piece, i) => {
    const room = Math.min(KEPT, frames - i * KEPT) * KEYS;
    all.set(piece.subarray(EDGE * KEYS, EDGE * KEYS + room), i * KEPT * KEYS);
  });
  return all;
}
