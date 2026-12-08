/** The lanes keys play: a keyboard plays piano, organ and synth parts. */
export const KEY_LANES = ['piano', 'organ', 'synth'];

/**
 * How late the player hears the backing, ms: the output latency the browser reports (ADR-005) – keys themselves are
 * not late, so it is all that is taken off.
 */
export const heardLate = (context: Pick<AudioContext, 'outputLatency' | 'baseLatency'>) =>
  ((context.outputLatency || context.baseLatency || 0) as number) * 1000;
