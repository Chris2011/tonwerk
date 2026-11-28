import { describe, expect, it } from 'vitest';
import { BANK, chooseSample, OFFSETS } from '@/plugins/builtin/sounds/sampleSets';
import { RECORDED } from '@/plugins/builtin/tuner/referenceTone';
import { theory } from '@/theory/startTheory';

describe('instrument samples', () => {
  it('has the piano from C2 to C7 in minor thirds', () => {
    expect([...BANK.piano!.keys()].sort((a, b) => a - b)).toEqual(Array.from({ length: 21 }, (_, i) => 36 + 3 * i));
  });

  it('plays a note from the nearest recording, shifted by playback rate', () => {
    const bank = {
      piano: new Map([
        [60, 'c4.mp3'],
        [63, 'eb4.mp3'],
      ]),
    };
    const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
    expect(chooseSample('piano', hz(60), bank)).toMatchObject({ url: 'c4.mp3', midi: 60 });
    expect(chooseSample('piano', hz(61), bank)!.rate).toBeCloseTo(2 ** (1 / 12), 10);
    expect(chooseSample('piano', hz(62), bank)).toMatchObject({ url: 'eb4.mp3', midi: 63 });
    expect(chooseSample('organ', 440, bank)).toBeUndefined();
  });
});

describe('recorded strings for the tuner', () => {
  it('has a recording for every string of the standard tuning of each recorded instrument', () => {
    for (const [instrument, sound] of Object.entries(RECORDED)) {
      const set = { guitar: 'steel', ukulele: 'nylon', bass: 'bass', banjo: 'banjo', piano: 'piano' }[sound];
      for (const midi of theory.tuningsOf(instrument as (typeof theory.INSTRUMENTS)[number])[0]!.strings) {
        expect(chooseSample(set, theory.midiToFrequency(midi))?.midi, `${instrument} ${theory.noteName(midi)}`).toBe(midi);
      }
    }
  });

  it('takes the recording’s own deviation out of the playback rate, also at another concert pitch', () => {
    const lowE = chooseSample('steel', theory.midiToFrequency(40))!;
    expect(lowE.offset).toBe(OFFSETS.steel![40]);
    expect(theory.centsBetween(theory.midiToFrequency(40), theory.midiToFrequency(40) * 2 ** (lowE.offset / 1200) * lowE.rate)).toBeCloseTo(
      0,
      10,
    );
    const at442 = chooseSample('steel', theory.midiToFrequency(40, 442))!;
    expect(at442.midi).toBe(40);
    expect(at442.rate).toBeGreaterThan(lowE.rate);
    expect(chooseSample('steel', theory.midiToFrequency(41))?.midi).toBe(40); // F2 from E2
    expect(RECORDED.violin).toBeUndefined(); // plucked by the tuner itself
  });
});
