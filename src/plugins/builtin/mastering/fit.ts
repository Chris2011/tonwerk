/** How near to the target is near enough (LU), and how often it is tried: each try renders the whole song. */
const NEAR_LU = 0.2;
const TRIES = 5;
const GAIN = { min: -12, max: 24 };

/**
 * The limiter's gain (dB) that brings the song to `target` LUFS, and the loudness it has then. The harder the limiter
 * works, the less louder a dB makes it – so it is measured again after each step. Nothing for a song without sound.
 */
export async function fitGain(
  measure: (gain: number) => Promise<number>,
  target: number,
): Promise<{ gain: number; loudness: number } | undefined> {
  let best: { gain: number; loudness: number } | undefined;
  let gain = 0;
  for (let i = 0; i < TRIES; i++) {
    const loudness = await measure(gain);
    if (loudness === -Infinity) {
      return undefined;
    }
    // how much louder a dB made it last time
    const slope = best && gain !== best.gain ? (loudness - best.loudness) / (gain - best.gain) : 1;
    if (!best || Math.abs(target - loudness) < Math.abs(target - best.loudness)) {
      best = { gain, loudness };
    }
    const next = Math.min(GAIN.max, Math.max(GAIN.min, gain + (target - loudness) / Math.min(1, Math.max(0.3, slope))));
    const rounded = Math.round(next * 10) / 10;
    if (Math.abs(target - loudness) <= NEAR_LU || rounded === gain) {
      break;
    }
    gain = rounded;
  }
  return best;
}
