/** Shorter recordings are a slip of the finger (seconds). */
const MIN_S = 0.2;

export interface Take {
  /** Where in the recording the clip begins, and how long it is (frames). */
  offset: number;
  length: number;
}

/**
 * Which part of a recording belongs to the song. The microphone runs since before the count-in; what was played to the
 * song's first moment (`songTime`, seconds on the audio clock) arrives `latency` later: through the speaker, the air
 * and the microphone. Undefined when nothing (or next to nothing) was recorded after it.
 */
export function takeOf(
  recording: { firstFrame: number; frames: number; sampleRate: number },
  songTime: number,
  latency: number,
): Take | undefined {
  const { firstFrame, frames, sampleRate } = recording;
  const offset = Math.max(0, Math.round((songTime + latency) * sampleRate) - firstFrame);
  const length = frames - offset;
  return length >= MIN_S * sampleRate ? { offset, length } : undefined;
}

/**
 * The passes of a recording made over a loop: each the loop's length, from where its pass began (the song's first
 * moment heard plus a loop's length for each pass before). A last pass shorter than half a second is left out.
 */
export function passesOf(
  recording: { firstFrame: number; frames: number; sampleRate: number },
  songTime: number,
  latency: number,
  loopSeconds: number,
): Take[] {
  const { firstFrame, frames, sampleRate } = recording;
  const loop = Math.round(loopSeconds * sampleRate);
  const passes: Take[] = [];
  for (let i = 0; ; i++) {
    const offset = Math.round((songTime + i * loopSeconds + latency) * sampleRate) - firstFrame;
    const length = Math.min(loop, frames - offset);
    if (offset < 0 || length < sampleRate / 2) {
      return passes;
    }
    passes.push({ offset, length });
  }
}

/**
 * Where a moment of the song lies in a recording (punch in): `fromSeconds` after the song's first moment heard.
 * Undefined when the recording does not reach it.
 */
export function punchAt(
  recording: { firstFrame: number; frames: number; sampleRate: number },
  songTime: number,
  latency: number,
  fromSeconds: number,
): number | undefined {
  const offset = Math.round((songTime + fromSeconds + latency) * recording.sampleRate) - recording.firstFrame;
  return offset >= 0 && offset < recording.frames ? offset : undefined;
}
