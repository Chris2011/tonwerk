import { describe, expect, it } from 'vitest';
import { paramsOf } from '@/plugin-api';
import { EFFECTS } from '@/plugins/builtin/fx-basic/effects';
import { duckBlock, newDuckState } from '@/plugins/builtin/fx-basic/duckCore';
import { gateBlock, newGateState } from '@/plugins/builtin/fx-basic/gateCore';
import { delayOf, limiterBlock, newLimiterState } from '@/plugins/builtin/fx-basic/limiterCore';
import { measureLoudness } from '@/analysis/loudness';
import { impulseSamples } from '@/plugins/builtin/fx-basic/impulse';
import { driveCurve } from '@/plugins/builtin/fx-basic/shapes';

describe('effects', () => {
  it('have presets within the range of every knob, and a name for each', () => {
    for (const type of EFFECTS) {
      expect(type.presets.length).toBeGreaterThan(1);
      for (const preset of type.presets) {
        expect(paramsOf(type, preset.params)).toEqual(preset.params);
      }
      for (const param of type.params) {
        expect(param.default).toBeGreaterThanOrEqual(param.min);
        expect(param.default).toBeLessThanOrEqual(param.max);
      }
    }
  });

  it('knobs: out of range are kept in, missing ones at their default', () => {
    const eq = EFFECTS.find((e) => e.id === 'fx-basic.eq')!;
    expect(paramsOf(eq, { low: 40, high: Number.NaN })).toEqual({ low: 12, mid: 0, midFreq: 1000, high: 0 });
  });
});

describe('the drive curve', () => {
  it('passes silence as silence, reaches full scale at both ends, and clips harder with more drive', () => {
    for (const bias of [0, 0.1]) {
      const curve = driveCurve(20, bias, 2049);
      expect(curve[1024]).toBeCloseTo(0, 6);
      expect(curve[0]).toBeCloseTo(-1, 6);
      expect(curve[2048]).toBeCloseTo(1, 6);
    }
    // a quarter of the way up: more drive, nearer to full
    expect(driveCurve(30, 0, 2049)[1536]!).toBeGreaterThan(driveCurve(6, 0, 2049)[1536]!);
  });
});

describe('the tail of an effect', () => {
  it('rings on as long as its room, or until its echoes are 60 dB down', () => {
    const tail = (id: string, p: Record<string, number>) => {
      const type = EFFECTS.find((e) => e.id === id)!;
      return type.tail!(paramsOf(type, p));
    };
    expect(tail('fx-basic.reverb', { size: 2.5, predelay: 100 })).toBeCloseTo(2.6);
    expect(tail('fx-basic.delay', { time: 500, feedback: 50 })).toBeCloseTo(0.5 * 9.97, 1);
    expect(tail('fx-basic.delay', { time: 2000, feedback: 95 })).toBe(10);
  });
});

describe('the gate', () => {
  const p = { threshold: -20, floor: -60, attack: 0.5, release: 10, hold: 5 };
  const rate = 1000;

  it('lets the loud through and turns the quiet down to its floor', () => {
    const state = newGateState();
    const loud = new Float32Array(100).fill(0.5);
    const out = [new Float32Array(100)];
    gateBlock([loud], out, p, state, rate);
    expect(out[0]![99]).toBeCloseTo(0.5, 3);
    const quiet = new Float32Array(200).fill(0.01);
    const after = [new Float32Array(200)];
    gateBlock([quiet], after, p, state, rate);
    expect(after[0]![199]).toBeCloseTo(0.01 * 10 ** (-60 / 20), 6);
  });

  it('opens by another track when it has a key', () => {
    const state = newGateState();
    const out = [new Float32Array(100)];
    // quiet itself, but the key is loud: open
    gateBlock([new Float32Array(100).fill(0.01)], out, p, state, rate, [new Float32Array(100).fill(0.5)]);
    expect(out[0]![99]).toBeCloseTo(0.01, 4);
  });

  it('stays open just below the threshold (no chatter), and plays mono into both sides', () => {
    const state = newGateState();
    gateBlock([new Float32Array(50).fill(0.2)], [new Float32Array(50)], p, state, rate);
    const just = new Float32Array(50).fill(0.08); // −22 dB: below −20, above −26
    const out = [new Float32Array(50), new Float32Array(50)];
    gateBlock([just], out, p, state, rate);
    expect(out[0]![49]).toBeCloseTo(0.08, 3);
    expect(out[1]![49]).toBeCloseTo(0.08, 3);
  });
});

describe('the reverb room', () => {
  it('dies away to −60 dB at its size, and is the same every time', () => {
    const a = impulseSamples(1000, 2, 1);
    expect(a).toHaveLength(2000);
    const peak = (from: number, to: number) => Math.max(...a.slice(from, to).map(Math.abs));
    expect(peak(0, 100)).toBeGreaterThan(0.5);
    expect(peak(1900, 2000)).toBeLessThan(0.0015);
    expect(impulseSamples(1000, 2, 1)).toEqual(a);
  });
});

describe('the ducking', () => {
  const p = { threshold: -30, amount: -20, attack: 1, release: 20 };
  const rate = 1000;

  it('turns the sound down while the key plays, and up again after it', () => {
    const state = newDuckState();
    const music = new Float32Array(100).fill(0.5);
    const out = [new Float32Array(100)];
    duckBlock([music], [new Float32Array(100).fill(0.3)], out, p, state, rate);
    expect(out[0]![99]).toBeCloseTo(0.05, 3);
    const back = [new Float32Array(300)];
    duckBlock([new Float32Array(300).fill(0.5)], [new Float32Array(300)], back, p, state, rate);
    expect(back[0]![299]).toBeCloseTo(0.5, 2);
  });

  it('is driven by the sound itself without a key', () => {
    const state = newDuckState();
    const out = [new Float32Array(100)];
    duckBlock([new Float32Array(100).fill(0.001)], [], out, p, state, rate);
    expect(out[0]![99]).toBeCloseTo(0.001, 5);
  });
});

describe('the limiter', () => {
  const rate = 48_000;
  const play = (input: Float32Array, p: { gain: number; ceiling: number }, size = 128) => {
    const state = newLimiterState(rate, p);
    const out = [new Float32Array(input.length), new Float32Array(input.length)];
    for (let at = 0; at < input.length; at += size) {
      limiterBlock(
        [input.subarray(at, at + size)],
        out.map((o) => o.subarray(at, at + size)),
        p,
        state,
        rate,
      );
    }
    return { out, delay: delayOf(state) };
  };

  it('leaves what is under the ceiling as it is, only later, on both sides', () => {
    const input = Float32Array.from({ length: 4800 }, (_, i) => 0.5 * Math.sin(i / 10));
    const { out, delay } = play(input, { gain: 0, ceiling: -1 });
    for (const side of out) {
      for (let i = delay; i < input.length; i += 97) {
        expect(side[i]).toBeCloseTo(input[i - delay]!, 5);
      }
    }
  });

  it('keeps every peak under the ceiling, also between the samples, however hard it is driven', () => {
    // drum hits and a tone whose peaks lie between the samples
    let seed = 1;
    const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const input = Float32Array.from(
      { length: rate },
      (_, i) => 0.5 * Math.sin((Math.PI * i) / 2 + Math.PI / 4) + noise() * Math.exp(-(i % 9600) / 800),
    );
    const { out } = play(input, { gain: 12, ceiling: -1 });
    const { truePeak } = measureLoudness(out, rate);
    expect(truePeak).toBeLessThan(-0.9);
    expect(truePeak).toBeGreaterThan(-2);
  });
});
