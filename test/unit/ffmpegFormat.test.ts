// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { channelsOf, decode, type LibAv } from '@/plugins/builtin/format-ffmpeg/decode';

const DECODER = 'src/plugins/builtin/format-ffmpeg/decoder/decoder';
const load = async (): Promise<LibAv> => {
  const { default: factory } = await import(/* @vite-ignore */ new URL(`../../${DECODER}.js`, import.meta.url).href);
  return factory({ wasmurl: resolve(`${DECODER}.wasm`) });
};
const read = async (name: string) => decode(await load(), new Blob([readFileSync(`test/fixtures/audio/${name}`)]), name);

const peak = (samples: Float32Array) => samples.reduce((most, s) => Math.max(most, Math.abs(s)), 0);
/** Up through zero so many times a second, without the edges, where codecs fade. */
function pitch(samples: Float32Array, rate: number): number {
  const middle = samples.subarray(samples.length / 4, (samples.length * 3) / 4);
  let up = 0;
  middle.forEach((s, i) => (up += i && middle[i - 1]! < 0 && s >= 0 ? 1 : 0));
  return (up * rate) / middle.length;
}

/** An AIFF file: 16 bits, the high byte first. */
function aiff(samples: number[], rate: number): Blob {
  const view = new DataView(new ArrayBuffer(54 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'FORM');
  view.setUint32(4, view.byteLength - 8);
  text(8, 'AIFFCOMM');
  view.setUint32(16, 18);
  view.setUint16(20, 1);
  view.setUint32(22, samples.length);
  view.setUint16(26, 16);
  // the rate as an 80-bit float
  const exponent = Math.floor(Math.log2(rate));
  view.setUint16(28, 16_383 + exponent);
  view.setUint32(30, rate * 2 ** (31 - exponent));
  text(38, 'SSND');
  view.setUint32(42, 8 + samples.length * 2);
  samples.forEach((s, i) => view.setInt16(54 + i * 2, s));
  return new Blob([view.buffer]);
}

describe('audio files the browser cannot read', () => {
  it('WMA, AC-3 and the sound of a video: the tone, its length and its channels', async () => {
    const expected = { 'tone.wma': [44_100, 2], 'tone.ac3': [48_000, 1], 'tone.avi': [44_100, 1] } as const;
    for (const [name, [rate, channels]] of Object.entries(expected)) {
      const sound = await read(name);
      expect([name, sound.sampleRate, sound.channels.length]).toEqual([name, rate, channels]);
      expect(sound.channels[0]!.length / rate).toBeGreaterThan(0.95);
      expect(sound.channels[0]!.length / rate).toBeLessThan(1.15);
      expect(Math.abs(pitch(sound.channels[0]!, rate) - 440)).toBeLessThan(3);
    }
    const [left, right] = (await read('tone.wma')).channels;
    expect(peak(left!) / peak(right!)).toBeCloseTo(2, 1);
  });

  it('AIFF: every sample as it was', async () => {
    const samples = Array.from({ length: 5000 }, (_, i) => ((i * 7919) % 65_536) - 32_768);
    const sound = await decode(await load(), aiff(samples, 44_100), 'a.aiff');
    expect(sound.sampleRate).toBe(44_100);
    expect([...sound.channels[0]!].map((s) => s * 32_768)).toEqual(samples);
  });

  it('AMR, as phones record: 20 ms a frame', async () => {
    const frames = new Uint8Array(6 + 50 * 32);
    for (let at = 6; at < frames.length; at += 32) {
      frames[at] = 0x3c; // 12.2 kbit/s, a good frame
    }
    frames.set(new TextEncoder().encode('#!AMR\n'));
    const sound = await decode(await load(), new Blob([frames]), 'a.amr');
    expect([sound.sampleRate, sound.channels.map((c) => c.length)]).toEqual([8000, [8000]]);
  });

  it('a file without sound is refused', async () => {
    await expect(decode(await load(), new Blob(['no sound at all']), 'a.wma')).rejects.toThrow();
  });

  it('whole numbers become floats, packed channels are taken apart', () => {
    const frame = { channels: 2, nb_samples: 2, sample_rate: 1 };
    expect(channelsOf({ ...frame, data: Int16Array.of(16_384, -32_768, 0, 8192) }).map((c) => [...c])).toEqual([
      [0.5, 0],
      [-1, 0.25],
    ]);
    expect(channelsOf({ ...frame, data: [Uint8Array.of(0, 128), Uint8Array.of(192, 64)] }).map((c) => [...c])).toEqual([
      [-1, 0],
      [0.5, -0.5],
    ]);
  });
});
