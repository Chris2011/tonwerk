/** Bits a sample: whole numbers (16, 24) or floating point (32). */
export type WavBits = 16 | 24 | 32;

/**
 * Audio as a WAV file. 16 bits get a little noise (TPDF dither) so that quiet parts fade out smoothly instead of
 * in steps; 32 bits keep every sample as it is, also beyond full scale. `clipped`: samples cut off at full scale.
 */
export function encodeWav(
  channels: readonly Float32Array[],
  sampleRate: number,
  bits: WavBits,
  random: () => number = Math.random,
): { data: ArrayBuffer; clipped: number } {
  const frames = channels[0]?.length ?? 0;
  const bytes = bits / 8;
  const size = frames * channels.length * bytes;
  const view = new DataView(new ArrayBuffer(44 + size));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, bits === 32 ? 3 : 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels.length * bytes, true);
  view.setUint16(32, channels.length * bytes, true);
  view.setUint16(34, bits, true);
  text(36, 'data');
  view.setUint32(40, size, true);

  const full = bits === 16 ? 32767 : 8388607;
  let clipped = 0;
  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (const channel of channels) {
      const v = channel[i]!;
      if (bits === 32) {
        view.setFloat32(at, v, true);
      } else {
        const dither = bits === 16 ? random() - random() : 0;
        const whole = Math.round(v * full + dither);
        if (whole > full || whole < -full) {
          clipped++;
        }
        const s = Math.max(-full, Math.min(full, whole));
        if (bits === 16) {
          view.setInt16(at, s, true);
        } else {
          view.setUint8(at, s & 0xff);
          view.setInt16(at + 1, s >> 8, true);
        }
      }
      at += bytes;
    }
  }
  return { data: view.buffer, clipped };
}

/** A name for a file, without the characters file systems refuse. */
export const fileName = (...parts: string[]): string =>
  `${
    parts
      .map((p) => p.replace(/[\\/:*?"<>|]+/g, '_').trim())
      .filter(Boolean)
      .join(' - ') || 'Tonwerk'
  }.wav`;
