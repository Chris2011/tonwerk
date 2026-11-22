import { describe, expect, it } from 'vitest';
import { chooseSample, OFFSETS, SAMPLE_SETS } from '@/plugins/tuner/sampleBank';
import { theory } from '@/theory/startTheory';

describe('sampleBank', () => {
  it('has a recording for every string of the standard tuning of each sampled instrument', () => {
    for (const instrument of Object.keys(SAMPLE_SETS)) {
      for (const midi of theory.tuningsOf(instrument as (typeof theory.INSTRUMENTS)[number])[0]!.strings) {
        const choice = chooseSample(instrument, theory.midiToFrequency(midi));
        expect(choice?.midi, `${instrument} ${theory.noteName(midi)}`).toBe(midi);
      }
    }
  });

  it('takes the recording’s own deviation out of the playback rate', () => {
    const lowE = chooseSample('guitar-6', theory.midiToFrequency(40))!;
    expect(lowE.offset).toBe(OFFSETS.steel![40]);
    expect(theory.centsBetween(theory.midiToFrequency(40), theory.midiToFrequency(40) * 2 ** (lowE.offset / 1200) * lowE.rate)).toBeCloseTo(
      0,
      10,
    );
    // Another concert pitch shifts the same recording.
    const at442 = chooseSample('guitar-6', theory.midiToFrequency(40, 442))!;
    expect(at442.midi).toBe(40);
    expect(at442.rate).toBeGreaterThan(lowE.rate);
  });

  it('plays notes between recordings from the nearest one; instruments without recordings get none', () => {
    expect(chooseSample('guitar-6', theory.midiToFrequency(41))?.midi).toBe(40); // F2 from E2
    expect(chooseSample('violin', 440)).toBeUndefined();
    expect(chooseSample('mandolin', 440)).toBeUndefined();
  });
});
