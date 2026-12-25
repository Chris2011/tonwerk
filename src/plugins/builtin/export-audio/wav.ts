/** Bits a sample: whole numbers (16, 24) or floating point (32). */
export type WavBits = 16 | 24 | 32;
export type AudioFormat = 'wav' | 'flac' | 'mp3' | 'ogg' | 'opus';

/**
 * Audio in whole numbers of 16 or 24 bits. 16 bits get a little noise (TPDF dither) so that quiet parts fade out
 * smoothly instead of in steps. `clipped`: samples cut off at full scale.
 */
export function wholeSamples(
  channels: readonly Float32Array[],
  bits: 16 | 24,
  random: () => number = Math.random,
): { samples: Int32Array[]; clipped: number } {
  const full = bits === 16 ? 32767 : 8388607;
  let clipped = 0;
  const samples = channels.map((channel) =>
    Int32Array.from(channel, (v) => {
      const whole = Math.round(v * full + (bits === 16 ? random() - random() : 0));
      if (whole > full || whole < -full) {
        clipped++;
      }
      return Math.max(-full, Math.min(full, whole));
    }),
  );
  return { samples, clipped };
}

/**
 * Audio as a WAV file: 16 and 24 bits as `wholeSamples`; 32 bits keep every sample as it is, also beyond full scale.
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

  const { samples, clipped } = bits === 32 ? { samples: channels, clipped: 0 } : wholeSamples(channels, bits, random);
  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (const channel of samples) {
      const v = channel[i]!;
      if (bits === 32) {
        view.setFloat32(at, v, true);
      } else if (bits === 16) {
        view.setInt16(at, v, true);
      } else {
        view.setUint8(at, v & 0xff);
        view.setInt16(at + 1, v >> 8, true);
      }
      at += bytes;
    }
  }
  return { data: view.buffer, clipped };
}

/** A name for a file, without the characters file systems refuse. */
export const fileName = (format: AudioFormat, ...parts: string[]): string =>
  `${
    parts
      .map((p) => p.replace(/[\\/:*?"<>|]+/g, '_').trim())
      .filter(Boolean)
      .join(' - ') || 'Tonwerk'
  }.${format}`;
