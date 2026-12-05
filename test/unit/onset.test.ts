import { describe, expect, it } from 'vitest';
import { createOnsetDetector } from '@/analysis/onset';
import { pluckedString, SAMPLE_RATE, sine, whiteNoise } from '../fixtures/signals';

const ms = (n: number) => Math.round((n / 1000) * SAMPLE_RATE);
type Note = { at: number; make: (length: number) => Float32Array };
const pluck = (at: number, hz: number, gain = 1, seed = 1): Note => ({
  at,
  make: (n) => pluckedString(hz, n, { seed }).map((v) => v * gain),
});
/** `length` ms of a little noise with the notes started at their times (ms), mixed. */
function song(length: number, notes: Note[], noise = 0.005): Float32Array {
  const out = whiteNoise(ms(length), noise);
  for (const { at, make } of notes) {
    make(ms(length - at)).forEach((v, i) => (out[ms(at) + i]! += v));
  }
  return out;
}
/** The onsets found, in ms, fed in blocks of 128 samples as in an audio worklet. */
function onsetsOf(signal: Float32Array): number[] {
  const detector = createOnsetDetector(SAMPLE_RATE);
  const found: number[] = [];
  for (let i = 0; i < signal.length; i += 128) {
    found.push(...detector.push(signal.subarray(i, i + 128)).map((o) => (o.sample / SAMPLE_RATE) * 1000));
  }
  return found;
}
/** Each onset within 6 ms of the note it belongs to (a hop is about 5 ms), and no other. */
function expectOnsets(found: number[], at: number[]): void {
  expect(found).toHaveLength(at.length);
  found.forEach((time, i) => expect(Math.abs(time - at[i]!)).toBeLessThanOrEqual(6));
}

describe('onset detection (spectral flux)', () => {
  it('finds plucked notes on time, low and high', () => {
    const at = [200, 700, 1100, 1500];
    expectOnsets(
      onsetsOf(
        song(
          2000,
          at.map((t, k) => pluck(t, [82, 147, 196, 330][k]!)),
        ),
      ),
      at,
    );
  });

  it('finds the same note plucked again while it still rings', () => {
    expectOnsets(onsetsOf(song(2000, [pluck(200, 110), pluck(900, 110, 1, 3), pluck(1300, 110, 0.6, 5)])), [200, 900, 1300]);
  });

  it('finds fast notes (sixteenths at 120 BPM) and a soft one after a loud one', () => {
    const at = [100, 225, 350, 475, 600];
    expectOnsets(
      onsetsOf(
        song(
          1200,
          at.map((t, k) => pluck(t, 196 + k * 22, k === 4 ? 0.3 : 1)),
        ),
      ),
      at,
    );
  });

  it('hears notes through the hiss of a phone microphone', () => {
    const at = [200, 600, 1000];
    expectOnsets(
      onsetsOf(
        song(
          1500,
          at.map((t, k) => pluck(t, [110, 165, 220][k]!, 0.5)),
          0.03,
        ),
      ),
      at,
    );
  });

  it('takes a strummed chord – six strings within 30 ms – as one onset', () => {
    const strum = [82, 110, 147, 196, 247, 330].map((hz, k) => pluck(300 + k * 6, hz, 0.5, k + 1));
    const found = onsetsOf(song(1200, strum));
    expect(found).toHaveLength(1);
    expect(found[0]).toBeGreaterThanOrEqual(295);
    expect(found[0]).toBeLessThanOrEqual(335);
  });

  it('finds nothing in steady noise, a steady tone, a slow swell or silence', () => {
    expect(onsetsOf(song(2000, [], 0.2))).toEqual([]);
    expect(onsetsOf(song(2000, [{ at: 0, make: (n) => sine(440, n, 0.3) }]))).toEqual([]);
    const swell = sine(220, ms(2000), 0.3).map((v, i) => v * (i / ms(2000)));
    expect(onsetsOf(song(2000, [{ at: 0, make: () => swell }]))).toEqual([]);
    expect(onsetsOf(new Float32Array(ms(1000)))).toEqual([]);
  });
});
