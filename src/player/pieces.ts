import type { Stretch } from '@/audio/songTransport';

/** A clip as it plays: frames at the rate of the audio context, and where it begins in the song (seconds). */
export interface PlayedClip {
  start: number;
  /** Where it begins in its source, and how long it is. */
  offset: number;
  length: number;
  fadeIn: number;
  fadeOut: number;
}

/** A part of a clip that sounds in one go, from frame `start` to `end` of the audio clock. */
export interface Piece {
  start: number;
  end: number;
  /** Its first frame, counted from the beginning of the clip. */
  at: number;
  /** It begins or ends inside the clip because playing began, jumped or looped there: without a fade it would click. */
  cutIn: boolean;
  cutOut: boolean;
}

/**
 * The nearest whole frame. The bit on top decides halves one way: rounding errors in the 12th digit must not make two
 * neighbours differ by a frame.
 */
export const frameAt = (seconds: number, rate: number): number => Math.round(seconds * rate + 1e-4);

/**
 * What of a clip sounds in these stretches. All in whole frames, so pieces of neighbouring stretches join without a
 * gap (ADR-007). `begins`: the first stretch does not go on from one before.
 */
export function piecesOf(clip: PlayedClip, stretches: readonly Stretch[], rate: number, begins: boolean): Piece[] {
  return stretches.flatMap(({ time, from, to }, i) => {
    // the frame at which the clip begins, seen from this stretch – the same in every stretch until the song jumps
    const zero = frameAt(time - from + clip.start, rate);
    const start = Math.max(zero, frameAt(time, rate));
    const end = Math.min(zero + clip.length, frameAt(time + to - from, rate));
    if (end <= start) {
      return [];
    }
    return [
      {
        start,
        end,
        at: start - zero,
        cutIn: (begins || i > 0) && start > zero,
        cutOut: i < stretches.length - 1 && end < zero + clip.length,
      },
    ];
  });
}

/** How loud a clip is at one of its frames: 0 … 1, through its fades. */
export function fadeAt({ length, fadeIn, fadeOut }: PlayedClip, frame: number): number {
  const rise = fadeIn > 0 ? Math.min(1, frame / fadeIn) : 1;
  const fall = fadeOut > 0 ? Math.min(1, (length - frame) / fadeOut) : 1;
  return rise * fall;
}

/** How long the fade of a cut takes, in frames. */
const cutFrames = (rate: number): number => Math.round(rate * 0.003);

/** The loudness of a piece over time: straight lines from point to point, `frame` on the audio clock. */
export function envelopeOf(clip: PlayedClip, { start, end, at, cutIn, cutOut }: Piece, rate: number): { frame: number; gain: number }[] {
  const cut = Math.min(cutFrames(rate), Math.floor((end - start) / 2));
  const bends = [start, start - at + clip.fadeIn, start - at + clip.length - clip.fadeOut, end];
  if (cutIn) {
    bends.push(start + cut);
  }
  if (cutOut) {
    bends.push(end - cut);
  }
  return [...new Set(bends)]
    .filter((frame) => frame >= start && frame <= end)
    .sort((a, b) => a - b)
    .map((frame) => ({
      frame,
      gain: (cutIn && frame === start) || (cutOut && frame === end) ? 0 : fadeAt(clip, frame - start + at),
    }));
}

/** Puts the envelope of a piece on a gain, times `level`. */
export function shapeGain(gain: AudioParam, clip: PlayedClip, piece: Piece, rate: number, level: number): void {
  envelopeOf(clip, piece, rate).forEach(({ frame, gain: value }, i) => {
    const time = frame / rate;
    if (i === 0) {
      // from now, not from the piece on: an event at its very first frame may take hold a frame late – a click
      gain.value = value * level;
      gain.setValueAtTime(value * level, time);
    } else {
      gain.linearRampToValueAtTime(value * level, time);
    }
  });
}
