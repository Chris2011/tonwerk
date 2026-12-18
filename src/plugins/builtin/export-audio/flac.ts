/** Samples a frame: what most encoders take. */
const BLOCK = 4096;
/** The remainder of a full frame goes out in 16 parts, each with a Rice parameter of its own. */
const PARTS_LOG2 = 4;
/** Frames without a pause: about a third of a second's work. */
const PAUSE_EVERY = 128;
/** Codes of the frame header; any other rate is read from the head of the file. */
const RATES: Readonly<Record<number, number>> = { 88200: 1, 192000: 3, 44100: 9, 48000: 10, 96000: 11 };

const crcTable = (bits: 8 | 16, poly: number) =>
  Uint16Array.from({ length: 256 }, (_, byte) => {
    let crc = byte << (bits - 8);
    for (let i = 0; i < 8; i++) {
      crc = crc & (1 << (bits - 1)) ? (crc << 1) ^ poly : crc << 1;
    }
    return crc & (2 ** bits - 1);
  });
const CRC8 = crcTable(8, 0x07);
const CRC16 = crcTable(16, 0x8005);

class BitWriter {
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** The byte being written, and the bits of it that are. */
  private byte = 0;
  private bit = 0;

  constructor(size: number) {
    this.bytes = new Uint8Array(size);
  }

  /** The lowest `count` bits (32 at most) of a whole number, two's complement when negative. */
  write(value: number, count: number): void {
    for (let left = count; left > 0;) {
      const take = Math.min(8 - this.bit, left);
      left -= take;
      this.bytes[this.byte]! |= ((value >> left) & ((1 << take) - 1)) << (8 - this.bit - take);
      this.skip(take);
    }
  }

  /** Zeros, then a one. */
  unary(zeros: number): void {
    // the bytes are zero already
    this.skip(zeros);
    this.write(1, 1);
  }

  align(): void {
    this.skip((8 - this.bit) % 8);
  }

  /** Whole bytes written. */
  get length(): number {
    return this.byte;
  }

  private skip(bits: number): void {
    const to = this.bit + bits;
    this.byte += to >>> 3;
    this.bit = to & 7;
  }
}

/** One channel of a frame, with the predictor (a polynomial of order 0 … 4) that leaves the least. */
interface Plan {
  samples: Int32Array;
  bits: number;
  order: number;
  rest: Int32Array;
  /** Roughly how many bits it takes. */
  cost: number;
}

function plan(samples: Int32Array, bits: number): Plan {
  let best: Plan | undefined;
  let rest = samples;
  for (let order = 0; order <= Math.min(4, samples.length - 1); order++) {
    if (order) {
      // each order is the difference of the one before
      const next = new Int32Array(samples.length);
      for (let i = order; i < next.length; i++) {
        next[i] = rest[i]! - rest[i - 1]!;
      }
      rest = next;
    }
    let sum = 0;
    for (let i = order; i < rest.length; i++) {
      sum += Math.abs(rest[i]!);
    }
    const cost = order * bits + (samples.length - order) * Math.log2(1 + sum / (samples.length - order));
    if (!best || cost < best.cost) {
      best = { samples, bits, order, rest, cost };
    }
  }
  return best!;
}

/** Whole numbers without a sign: 0, −1, 1, −2 … become 0, 1, 2, 3 … */
const folded = (v: number) => (v >= 0 ? v * 2 : -v * 2 - 1);

/** The Rice parameter that takes the fewest bits for these, and how many. */
function rice(rest: Int32Array, from: number, to: number): { k: number; bits: number } {
  let sum = 0;
  for (let i = from; i < to; i++) {
    sum += folded(rest[i]!);
  }
  const guess = Math.max(0, Math.floor(Math.log2(Math.max(1, sum / (to - from)))));
  let best = { k: 0, bits: Infinity };
  for (let k = Math.max(0, guess - 1); k <= Math.min(30, guess + 1); k++) {
    let bits = (to - from) * (k + 1);
    for (let i = from; i < to; i++) {
      bits += folded(rest[i]!) >>> k;
    }
    if (bits < best.bits) {
      best = { k, bits };
    }
  }
  return best;
}

function subframe(out: BitWriter, { samples, bits, order, rest }: Plan): void {
  const n = samples.length;
  if (samples.every((v) => v === samples[0])) {
    out.write(0b00000000, 8);
    out.write(samples[0]!, bits);
    return;
  }
  const log2 = n === BLOCK ? PARTS_LOG2 : 0;
  const size = n >> log2;
  const parts = Array.from({ length: 1 << log2 }, (_, p) => {
    const from = Math.max(order, p * size);
    return { from, to: (p + 1) * size, ...rice(rest, from, (p + 1) * size) };
  });
  // noise: no prediction helps
  if (parts.reduce((sum, p) => sum + p.bits + 5, order * bits + 6) >= n * bits) {
    out.write(0b00000010, 8);
    samples.forEach((v) => out.write(v, bits));
    return;
  }
  out.write((0b001000 | order) << 1, 8);
  for (let i = 0; i < order; i++) {
    out.write(samples[i]!, bits);
  }
  const wide = parts.some((p) => p.k > 14);
  out.write(wide ? 1 : 0, 2);
  out.write(log2, 4);
  for (const { from, to, k } of parts) {
    out.write(k, wide ? 5 : 4);
    for (let i = from; i < to; i++) {
      const v = folded(rest[i]!);
      out.unary(v >>> k);
      out.write(v, k);
    }
  }
}

/** The number of a frame, coded like a character in UTF-8. */
function utf8(n: number): number[] {
  if (n < 0x80) {
    return [n];
  }
  const tail: number[] = [];
  let left = n;
  while (left >= 2 ** (6 - tail.length)) {
    tail.unshift(0x80 | (left & 0x3f));
    left >>>= 6;
  }
  return [((0xff00 >> (tail.length + 1)) & 0xff) | left, ...tail];
}

/**
 * Whole-number samples (16 or 24 bits) of one or two channels as a FLAC file (RFC 9639): every sample kept, in less
 * space. Fixed predictors; stereo as left and right, or one of them (or their middle) and the difference.
 * shortcut: no LPC predictors, so files some percent larger than the reference encoder's; its WASM build when that matters.
 */
export async function encodeFlac(channels: readonly Int32Array[], sampleRate: number, bits: 16 | 24): Promise<ArrayBuffer> {
  const frames = channels[0]?.length ?? 0;
  const blocks = Math.ceil(frames / BLOCK);
  // a frame never takes more than its samples as they are (one bit more for a difference) and its head
  const out = new BitWriter(64 + blocks * 40 + Math.ceil((frames * channels.length * (bits + 1)) / 8));
  [0x66, 0x4c, 0x61, 0x43, 0x80, 0, 0, 34].forEach((b) => out.write(b, 8));
  out.write(BLOCK, 16);
  out.write(BLOCK, 16);
  // the smallest and largest frame: unknown
  out.write(0, 24);
  out.write(0, 24);
  out.write(sampleRate, 20);
  out.write(channels.length - 1, 3);
  out.write(bits - 1, 5);
  out.write(Math.floor(frames / 2 ** 32), 4);
  out.write(frames, 32);
  // no MD5 of the samples: zeros say so
  [0, 0, 0, 0].forEach((v) => out.write(v, 32));

  for (let block = 0; block < blocks; block++) {
    // some seconds of work for a song: the page gets its turn now and then
    if (block % PAUSE_EVERY === PAUSE_EVERY - 1) {
      await new Promise((resolve) => setTimeout(resolve));
    }
    const start = out.length;
    const from = block * BLOCK;
    const to = Math.min(frames, from + BLOCK);
    let layout = channels.length - 1;
    let plans = channels.map((c) => plan(c.subarray(from, to), bits));
    if (plans.length === 2) {
      const [left, right] = plans as [Plan, Plan];
      const side = plan(
        left.samples.map((v, i) => v - right.samples[i]!),
        bits + 1,
      );
      const mid = plan(
        left.samples.map((v, i) => (v + right.samples[i]!) >> 1),
        bits,
      );
      for (const [code, pair] of [
        [0b1000, [left, side]],
        [0b1001, [side, right]],
        [0b1010, [mid, side]],
      ] as const) {
        if (pair[0].cost + pair[1].cost < plans[0]!.cost + plans[1]!.cost) {
          layout = code;
          plans = [...pair];
        }
      }
    }
    const whole = to - from === BLOCK;
    out.write(0xfff8, 16);
    out.write(whole ? 0b1100 : 0b0111, 4);
    out.write(RATES[sampleRate] ?? 0, 4);
    out.write(layout, 4);
    out.write(bits === 16 ? 0b100 : 0b110, 3);
    out.write(0, 1);
    utf8(block).forEach((b) => out.write(b, 8));
    if (!whole) {
      out.write(to - from - 1, 16);
    }
    out.write(
      out.bytes.subarray(start, out.length).reduce((crc, b) => CRC8[crc ^ b]!, 0),
      8,
    );
    plans.forEach((p) => subframe(out, p));
    out.align();
    out.write(
      out.bytes.subarray(start, out.length).reduce((crc, b) => ((crc << 8) & 0xffff) ^ CRC16[(crc >> 8) ^ b]!, 0),
      16,
    );
  }
  return out.bytes.buffer.slice(0, out.length);
}
