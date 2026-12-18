import { describe, expect, it } from 'vitest';
import { encodeWav, fileName } from '@/plugins/builtin/export-audio/wav';

const samples = (data: ArrayBuffer) => new DataView(data);

describe('WAV export', () => {
  const left = Float32Array.from([0, 0.5, -1, 1.5]);
  const right = Float32Array.from([0.25, -0.5, 1, -2]);

  it('16 bits: whole numbers with a little noise, what is too loud cut off and counted', () => {
    const { data, clipped } = encodeWav([left, right], 44_100, 16, () => 0.5);
    const view = samples(data);
    expect(data.byteLength).toBe(44 + 4 * 2 * 2);
    expect([view.getUint16(20, true), view.getUint16(22, true), view.getUint32(24, true), view.getUint16(34, true)]).toEqual([
      1, 2, 44_100, 16,
    ]);
    expect(Array.from({ length: 8 }, (_, i) => view.getInt16(44 + i * 2, true))).toEqual([
      0, 8192, 16384, -16383, -32767, 32767, 32767, -32767,
    ]);
    expect(clipped).toBe(2);
  });

  it('16 bits: the noise is at most a step either way', () => {
    let n = 0;
    const random = () => [0, 0.99, 0.99, 0][n++ % 4]!;
    const { data } = encodeWav([Float32Array.from([0, 0])], 48_000, 16, random);
    expect([samples(data).getInt16(44, true), samples(data).getInt16(46, true)]).toEqual([-1, 1]);
  });

  it('24 bits: three bytes a sample', () => {
    const { data } = encodeWav([Float32Array.from([0.5, -0.5])], 48_000, 24);
    const view = samples(data);
    const at = (i: number) => view.getUint8(44 + i * 3) | (view.getInt16(45 + i * 3, true) << 8);
    expect([at(0), at(1)]).toEqual([4194304, -4194303]);
  });

  it('32 bits: every sample as it is, also beyond full scale', () => {
    const { data, clipped } = encodeWav([left], 48_000, 32);
    expect(samples(data).getUint16(20, true)).toBe(3);
    expect(new Float32Array(data.slice(44))).toEqual(left);
    expect(clipped).toBe(0);
  });

  it('names files so that every system takes them', () => {
    expect(fileName('wav', 'My: song?', 'Voice / take 2')).toBe('My_ song_ - Voice _ take 2.wav');
    expect(fileName('wav', '  ')).toBe('Tonwerk.wav');
  });
});
