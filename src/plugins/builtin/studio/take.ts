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
