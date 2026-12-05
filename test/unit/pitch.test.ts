import { describe, expect, it, vi } from 'vitest';
import { createFft } from '@/analysis/fft';
import { createPitchDetector } from '@/analysis/pitch';
import { SharedWorklet } from '@/analysis/sharedWorklet';
import { PitchTracker, type PitchEstimate } from '@/analysis/pitchTracker';
import { AudioEngine } from '@/audio/audioEngine';
import { centsBetween, midiToFrequency } from '@/theory/notes';
import { pluckedString, SAMPLE_RATE, sine, weakFundamental, whiteNoise } from '../fixtures/signals';

const WINDOW = 4096; // the worklet's window: room for a period of 30 Hz
const detect = createPitchDetector(WINDOW, SAMPLE_RATE);

/** All 14 instruments: bass B0 and E1, cello C2, guitars, violin E5, and high notes. */
const NOTES = [23, 28, 35, 36, 38, 40, 45, 50, 55, 59, 64, 69, 76, 81, 88].map((m) => midiToFrequency(m));
/** Slightly out of tune, as a tuner sees it. */
const DETUNE = [-23.4, -4.2, 0, 1.7, 37.9];

describe('pitch detection (YIN)', () => {
  it('finds sines within ±1 cent', () => {
    for (const note of NOTES) {
      for (const d of DETUNE) {
        const f = note * 2 ** (d / 1200);
        const pitch = detect(sine(f, WINDOW))!;
        expect(Math.abs(centsBetween(pitch.frequency, f)), `${f.toFixed(2)} Hz`).toBeLessThan(1);
        expect(pitch.clarity).toBeGreaterThan(0.95);
      }
    }
  });

  it('finds plucked strings with a weak fundamental within ±1 cent, without octave errors', () => {
    for (const note of NOTES) {
      for (const d of DETUNE) {
        const f = note * 2 ** (d / 1200);
        const pitch = detect(pluckedString(f, WINDOW, { seed: Math.round(f) }))!;
        expect(Math.abs(centsBetween(pitch.frequency, f)), `${f.toFixed(2)} Hz`).toBeLessThan(1);
      }
    }
  });

  it('does not jump an octave up when the fundamental is almost missing (low strings, small microphones)', () => {
    for (const note of NOTES) {
      for (const d of DETUNE) {
        const f = note * 2 ** (d / 1200);
        const pitch = detect(weakFundamental(f, WINDOW))!;
        expect(Math.abs(centsBetween(pitch.frequency, f)), `${f.toFixed(2)} Hz`).toBeLessThan(1);
      }
    }
  });

  it('names no pitch in noise or silence, and needs a full window', () => {
    expect(detect(whiteNoise(WINDOW))).toBeNull();
    expect(detect(new Float32Array(WINDOW))).toBeNull();
    expect(detect(sine(440, WINDOW - 1))).toBeNull();
  });
});

describe('PitchTracker', () => {
  const at = (frequency: number | null, rms = 0.1, clarity = 0.95) => ({ frequency, rms, clarity, time: 0 });

  it('smooths with a median and ignores outliers', () => {
    const tracker = new PitchTracker({ size: 5 });
    [440, 441, 439, 470, 440].forEach((f) => tracker.push(at(f)));
    expect(tracker.current()).toBe(440);
  });

  it('gates silence and unclear blocks, and forgets after a pause', () => {
    const tracker = new PitchTracker({ size: 3, gateDb: -40 });
    expect(tracker.push(at(440, 0.001))).toBeNull(); // −60 dB: below the gate
    expect(tracker.push(at(440, 0.1, 0.3))).toBeNull(); // not periodic enough
    tracker.push(at(440));
    expect(tracker.push(at(null))).toBe(440); // a short gap keeps the note
    tracker.push(at(null));
    expect(tracker.push(at(null))).toBeNull(); // three misses: note is gone
  });

  it('folds single octave errors, but accepts a real octave change', () => {
    const tracker = new PitchTracker({ size: 5 });
    [110, 110, 110].forEach((f) => tracker.push(at(f)));
    expect(tracker.push(at(220))).toBe(110); // one octave slip is folded back
    [220, 220, 220].forEach((f) => tracker.push(at(f)));
    expect(tracker.current()).toBe(220); // it persisted: the player went up an octave
  });
});

describe('FFT', () => {
  it('matches a plain DFT and inverts', () => {
    const n = 16;
    const signal = Array.from({ length: n }, (_, i) => Math.sin(i * 0.9) + 0.3 * Math.cos(i * 2.1));
    const re = Float64Array.from(signal);
    const im = new Float64Array(n);
    createFft(n)(re, im);
    for (let k = 0; k < n; k++) {
      let dr = 0;
      let di = 0;
      signal.forEach((x, t) => {
        dr += x * Math.cos((-2 * Math.PI * k * t) / n);
        di += x * Math.sin((-2 * Math.PI * k * t) / n);
      });
      expect(re[k]).toBeCloseTo(dr, 10);
      expect(im[k]).toBeCloseTo(di, 10);
    }
    createFft(n)(re, im, true);
    expect(Array.from(re, (v) => v / n)).toEqual(signal.map((v) => expect.closeTo(v, 10)));
    expect(() => createFft(12)).toThrow(RangeError);
  });
});

describe('SharedWorklet (pitch, chroma …)', () => {
  it('shares one worklet per source and removes it with the last listener', async () => {
    const ports: { onmessage: ((e: MessageEvent) => void) | null }[] = [];
    const ctx = {
      destination: {},
      audioWorklet: { addModule: vi.fn(async () => {}) },
      createGain: () => ({ gain: { value: 1 }, connect: vi.fn((n: unknown) => n) }),
    };
    const createNode = vi.fn(() => {
      const port = { onmessage: null };
      ports.push(port);
      return { port, connect: vi.fn((n: unknown) => n), disconnect: vi.fn() } as unknown as AudioWorkletNode;
    });
    const analysis = new SharedWorklet<PitchEstimate>(
      new AudioEngine(() => ctx as unknown as AudioContext),
      '/pitch.js',
      'tonwerk-pitch',
      createNode,
    );
    const source = { connect: vi.fn(), disconnect: vi.fn() } as unknown as AudioNode;

    const a: PitchEstimate[] = [];
    const b: PitchEstimate[] = [];
    const [subA, subB] = await Promise.all([analysis.listen(source, (e) => a.push(e)), analysis.listen(source, (e) => b.push(e))]);
    expect(ctx.audioWorklet.addModule).toHaveBeenCalledTimes(1);
    expect(createNode).toHaveBeenCalledTimes(1);

    ports[0]!.onmessage!({ data: { frequency: 440, clarity: 1, rms: 0.1, time: 0 } } as MessageEvent);
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);

    subA.dispose();
    expect(source.disconnect).not.toHaveBeenCalled();
    subB.dispose();
    expect(source.disconnect).toHaveBeenCalled();
    expect(ports[0]!.onmessage).toBeNull();
  });
});
