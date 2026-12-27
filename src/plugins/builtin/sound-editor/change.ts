import { AppError, type ServiceMap } from '@/plugin-api';

/** What can be done to the samples of a part; the first three here, the others by the audio tools. */
export const CHANGES = ['gain', 'fadeIn', 'fadeOut', 'normalise', 'reverse', 'tempo', 'pitch', 'pauses', 'tune', 'denoise'] as const;
export type Change = (typeof CHANGES)[number];

/** Louder or quieter by at most this (dB). */
const MOST_DB = 24;

/** Where the noise is learned: from samples that are only noise (`pure`), or from the quiet moments of any. */
export interface NoiseSample {
  sound: readonly Float32Array[];
  pure: boolean;
}

/** The samples changed; those given stay as they are. `noise`: only asked for when noise is taken out. */
export async function changed(
  how: Change,
  channels: readonly Float32Array[],
  rate: number,
  amount: number | undefined,
  tools: () => ServiceMap['audioTools'],
  noise: () => Promise<NoiseSample>,
): Promise<Float32Array[]> {
  if (how === 'gain') {
    if (amount === undefined || !(Math.abs(amount) <= MOST_DB)) {
      throw new AppError('sound-editor.invalid', `Louder or quieter by up to ${MOST_DB} dB`);
    }
    const gain = 10 ** (amount / 20);
    return channels.map((c) => c.map((v) => v * gain));
  }
  if (how === 'fadeIn' || how === 'fadeOut') {
    return channels.map((c) =>
      c.map((v, i) => {
        const along = (i + 0.5) / c.length;
        // half a cosine: no edge where it begins, none where it ends
        return v * (0.5 - 0.5 * Math.cos(Math.PI * (how === 'fadeIn' ? along : 1 - along)));
      }),
    );
  }
  if (how === 'denoise') {
    return tools().denoise(channels, rate, amount, await noise());
  }
  return how === 'reverse' ? tools().reverse(channels) : tools()[how](channels, rate, amount!);
}
