import { describe, expect, it } from 'vitest';
import { createOnsetDetector } from '@/analysis/onset';
import { createMatcher } from '@/plugins/builtin/play-along/engine/match';
import { drumOf, type Target } from '@/plugins/builtin/play-along/engine/targets';
import { midiDrums, roughDrum } from '@/plugins/builtin/play-drums/drums';
import { drumHit, SAMPLE_RATE, whiteNoise } from '../fixtures/signals';

describe('play-drums', () => {
  it('e-drums by MIDI: pads as their General MIDI drum, on the page clock minus the latency; other percussion left out', async () => {
    let listener: (event: { type: 'on' | 'off'; note: number; time: number }) => void = () => {};
    const midi = {
      connect: async () => {},
      onNote: (fn: typeof listener) => {
        listener = fn;
        return { dispose: () => (listener = () => {}) };
      },
    };
    const played: unknown[] = [];
    const session = await midiDrums(midi as never, drumOf, () => 20).start((input) => played.push(input));
    listener({ type: 'on', note: 36, time: 1000 });
    listener({ type: 'on', note: 38, time: 1100 });
    listener({ type: 'off', note: 38, time: 1150 });
    listener({ type: 'on', note: 56, time: 1200 }); // cowbell
    listener({ type: 'on', note: 42, time: 1300 });
    expect(played).toEqual([
      { kind: 'hit', drum: 'kick', time: 980 },
      { kind: 'hit', drum: 'snare', time: 1080 },
      { kind: 'hit', drum: 'hihat', time: 1280 },
    ]);
    session.stop();
    listener({ type: 'on', note: 36, time: 2000 });
    expect(played).toHaveLength(3);
  });
});

describe('play-drums by microphone', () => {
  /** The rough drum of every attack the onset analysis finds in a generated hit (a quiet room around it). */
  function heard(drum: 'kick' | 'snare' | 'hihat' | 'tom', seed: number): string[] {
    const signal = whiteNoise(SAMPLE_RATE, 0.002, seed);
    drumHit(drum, SAMPLE_RATE / 2, seed).forEach((v, i) => (signal[SAMPLE_RATE / 4 + i]! += v));
    const detector = createOnsetDetector(SAMPLE_RATE);
    const found: string[] = [];
    for (let i = 0; i < signal.length; i += 128) {
      detector.push(signal.subarray(i, i + 128)).forEach((onset) => found.push(roughDrum(onset.centroid)));
    }
    return found;
  }

  it('tells a kick, a snare (and a tom) and a hi-hat apart by their sound, one attack each', () => {
    for (const seed of [1, 2, 3]) {
      expect(heard('kick', seed)).toEqual(['kick']);
      expect(heard('snare', seed)).toEqual(['snare']);
      expect(heard('tom', seed)).toEqual(['snare']);
      expect(heard('hihat', seed)).toEqual(['cymbal']);
    }
  });

  it('a rough hit counts for the drums that sound alike; on easy any drum counts', () => {
    const targets: Target[] = [
      { id: 0, time: 0, duration: 100, bar: 0, kind: 'hit', drum: 'hihat' },
      { id: 1, time: 500, duration: 100, bar: 0, kind: 'hit', drum: 'tom' },
      { id: 2, time: 1000, duration: 100, bar: 0, kind: 'hit', drum: 'kick' },
    ];
    const rough = createMatcher(targets, { difficulty: 'medium' });
    expect(rough.play({ kind: 'hit', time: 10, drum: 'cymbal', rough: true })).toMatchObject({ target: 0, result: 'hit' });
    expect(rough.play({ kind: 'hit', time: 510, drum: 'snare', rough: true })).toMatchObject({ target: 1, result: 'hit' });
    expect(rough.play({ kind: 'hit', time: 1010, drum: 'snare', rough: true })).toBeUndefined();
    // the same sound from a pad (not rough) is no hi-hat
    expect(createMatcher(targets, { difficulty: 'medium' }).play({ kind: 'hit', time: 10, drum: 'cymbal' })).toBeUndefined();
    const easy = createMatcher(targets, { difficulty: 'easy', anyDrum: true });
    expect(easy.play({ kind: 'hit', time: 1010, drum: 'snare', rough: true })).toMatchObject({ target: 2, result: 'hit' });
  });
});
