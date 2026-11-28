import { describe, expect, it } from 'vitest';
import { createPitchDetector } from '@/analysis/pitch';
import { renderPluck } from '@/plugins/builtin/tuner/pluck';
import { VOICES } from '@/plugins/builtin/tuner/voices';
import { theory } from '@/theory/startTheory';

const RATE = 48000;
const detect = createPitchDetector(4096, RATE);
const rms = (s: Float32Array) => Math.sqrt(s.reduce((sum, v) => sum + v * v, 0) / s.length);

describe('renderPluck', () => {
  it('every string of every instrument sounds at its exact pitch (±1 cent)', () => {
    for (const tuning of theory.TUNINGS) {
      const voice = VOICES[tuning.instrument]!;
      tuning.strings.forEach((midi, index) => {
        const f = theory.midiToFrequency(midi);
        const samples = renderPluck(f, RATE, voice, 0.5, index + 1);
        const pitch = detect(samples.subarray(4800, 4800 + 4096))!;
        expect(Math.abs(theory.centsBetween(pitch.frequency, f)), `${tuning.id} ${theory.noteName(midi)}`).toBeLessThan(1);
      });
    }
  });

  it('follows the concert pitch and fades away', () => {
    const f = theory.midiToFrequency(45, 442);
    const samples = renderPluck(f, RATE, VOICES['guitar-6']!, 3);
    expect(Math.abs(theory.centsBetween(detect(samples.subarray(4800, 8896))!.frequency, f))).toBeLessThan(1);
    const early = rms(samples.subarray(0, RATE / 4));
    const late = rms(samples.subarray(2.5 * RATE, 2.75 * RATE));
    expect(late).toBeLessThan(early / 10);
  });

  it('is repeatable for the same string, different for another', () => {
    const v = VOICES.ukulele!;
    expect(renderPluck(440, RATE, v, 0.1, 1)).toEqual(renderPluck(440, RATE, v, 0.1, 1));
    expect(renderPluck(440, RATE, v, 0.1, 2)).not.toEqual(renderPluck(440, RATE, v, 0.1, 1));
  });
});
