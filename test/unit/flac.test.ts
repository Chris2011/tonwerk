import { describe, expect, it } from 'vitest';
import { cut } from '@/plugins/builtin/export-audio/exportAudio';
import { encodeFlac } from '@/plugins/builtin/export-audio/flac';

/** A small decoder after RFC 9639: only what the encoder writes, checksums and all. */
function decode(data: ArrayBuffer) {
  const bytes = new Uint8Array(data);
  let at = 0;
  const read = (n: number) => {
    let v = 0;
    for (let i = 0; i < n; i++, at++) {
      v = v * 2 + ((bytes[at >> 3]! >> (7 - (at & 7))) & 1);
    }
    return v;
  };
  const signed = (n: number) => {
    const v = read(n);
    return v >= 2 ** (n - 1) ? v - 2 ** n : v;
  };
  const crc = (from: number, to: number, bits: number, poly: number) => {
    let c = 0;
    for (const b of bytes.subarray(from, to)) {
      c ^= b << (bits - 8);
      for (let i = 0; i < 8; i++) {
        c = c & (1 << (bits - 1)) ? (c << 1) ^ poly : c << 1;
      }
      c &= 2 ** bits - 1;
    }
    return c;
  };
  expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe('fLaC');
  at = 8 * 8 + 80;
  const rate = read(20);
  const count = read(3) + 1;
  const bits = read(5) + 1;
  const total = read(36);
  at = 42 * 8;
  const out: number[][] = Array.from({ length: count }, () => []);
  const kinds = new Set<string>();
  for (let frame = 0; at < bytes.length * 8; frame++) {
    const start = at / 8;
    expect(read(16)).toBe(0xfff8);
    const size = read(4);
    read(4);
    const layout = read(4);
    expect(read(4)).toBe(bits === 16 ? 0b1000 : 0b1100);
    const lead = read(8);
    const more = lead < 0x80 ? 0 : Math.clz32(~(lead << 24)) - 1;
    let number = more ? lead & (0x3f >> more) : lead;
    for (let i = 0; i < more; i++) {
      number = number * 64 + (read(8) & 0x3f);
    }
    expect(number).toBe(frame);
    const n = size === 12 ? 4096 : read(16) + 1;
    expect(crc(start, at / 8, 8, 0x07)).toBe(read(8));
    const chans = Array.from({ length: count }, (_, c) => {
      const side = (layout === 9 && c === 0) || ((layout === 8 || layout === 10) && c === 1);
      const width = side ? bits + 1 : bits;
      const type = read(8) >> 1;
      kinds.add(type === 0 ? 'constant' : type === 1 ? 'verbatim' : 'fixed');
      if (type === 0) {
        return Array<number>(n).fill(signed(width));
      }
      if (type === 1) {
        return Array.from({ length: n }, () => signed(width));
      }
      const order = type & 7;
      const s = Array.from({ length: order }, () => signed(width));
      const paramBits = read(2) ? 5 : 4;
      const parts = 2 ** read(4);
      const by = [[], [1], [2, -1], [3, -3, 1], [4, -6, 4, -1]][order]!;
      for (let p = 0; p < parts; p++) {
        const k = read(paramBits);
        while (s.length < ((p + 1) * n) / parts) {
          let q = 0;
          while (!read(1)) {
            q++;
          }
          const v = q * 2 ** k + read(k);
          const rest = v % 2 ? -(v + 1) / 2 : v / 2;
          s.push(rest + by.reduce((sum, f, i) => sum + f * s[s.length - 1 - i]!, 0));
        }
      }
      return s;
    });
    at = Math.ceil(at / 8) * 8;
    expect(crc(start, at / 8, 16, 0x8005)).toBe(read(16));
    for (let i = 0; i < n; i++) {
      const x = chans[0]![i]!;
      const y = chans[1]?.[i] ?? 0;
      // the middle lost its last bit: the difference has it
      const left = layout === 9 ? x + y : layout === 10 ? (2 * x + (y & 1) + y) / 2 : x;
      const right = layout === 8 || layout === 10 ? left - y : y;
      [left, right].slice(0, count).forEach((v, c) => out[c]!.push(v));
    }
  }
  return { rate, bits, total, out, kinds };
}

describe('FLAC export', () => {
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const make = (n: number, f: (i: number) => number) => Int32Array.from({ length: n }, (_, i) => Math.round(f(i)));

  it.each([
    [16, 48_000],
    [24, 44_100],
    [24, 32_000],
  ] as const)('%i bits at %i Hz: every sample comes back, in less space', async (bits, rate) => {
    const full = 2 ** (bits - 1) - 1;
    // past 128 frames their number takes two bytes; the last frame is a short one
    const n = 4096 * 130 + 77;
    const left = make(n, (i) => full * (0.6 * Math.sin(i / 20) + 0.001 * noise()));
    const right = make(n, (i) => full * (0.5 * Math.sin(i / 20 + 0.1)));
    const data = await encodeFlac([left, right], rate, bits);
    const back = decode(data);
    expect([back.rate, back.bits, back.total]).toEqual([rate, bits, n]);
    expect(back.out[0]!.every((v, i) => v === left[i])).toBe(true);
    expect(back.out[1]!.every((v, i) => v === right[i])).toBe(true);
    expect(data.byteLength).toBeLessThan(n * 2 * (bits / 8) * 0.75);
  });

  it('full-scale noise, jumps from end to end and silence come back too', async () => {
    for (const bits of [16, 24] as const) {
      const full = 2 ** (bits - 1) - 1;
      const wild = make(9000, (i) => (i < 4096 ? full * noise() : i % 2 ? full : -full));
      const quiet = decode(await encodeFlac([wild, new Int32Array(9000)], 48_000, bits));
      expect(Int32Array.from(quiet.out[0]!)).toEqual(wild);
      expect(Int32Array.from(quiet.out[1]!)).toEqual(new Int32Array(9000));
      expect(quiet.kinds).toContain('constant');
      const opposite = wild.map((v) => -v);
      expect(Int32Array.from(decode(await encodeFlac([wild, opposite], 48_000, bits)).out[1]!)).toEqual(opposite);
    }
    expect(decode(await encodeFlac([Int32Array.of(5)], 48_000, 16)).out).toEqual([[5]]);
  });
});

describe('a part of the song', () => {
  it('is exactly as long as asked, quiet after the end of the song', () => {
    expect(cut([Float32Array.of(1, 2, 3, 4)], 1, 3)).toEqual([Float32Array.of(2, 3)]);
    expect(cut([Float32Array.of(1, 2, 3, 4)], 3, 6)).toEqual([Float32Array.of(4, 0, 0)]);
  });
});
