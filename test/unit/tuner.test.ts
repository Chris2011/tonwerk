import { describe, expect, it } from 'vitest';
import { tunerTarget } from '@/plugins/builtin/tuner/tunerTarget';
import { theory } from '@/theory/startTheory';

const standard = theory.findTuning('guitar-standard')!;
const at = (midi: number, cents = 0) => theory.midiToFrequency(midi) * 2 ** (cents / 1200);

describe('tunerTarget', () => {
  it('auto mode: finds the string and says how far off it is', () => {
    expect(tunerTarget(theory, at(45, -12), standard, 'auto', 0, 440)).toMatchObject({ stringIndex: 1, name: 'A2', inTune: false });
    expect(tunerTarget(theory, at(45, -12), standard, 'auto', 0, 440).cents).toBeCloseTo(-12, 6);
    expect(tunerTarget(theory, at(64, 2.5), standard, 'auto', 0, 440)).toMatchObject({ stringIndex: 5, name: 'E4', inTune: true });
  });

  it('auto mode: a note far from every string is shown as a plain note', () => {
    // C#5 is more than a semitone above the high E string.
    expect(tunerTarget(theory, at(73), standard, 'auto', 0, 440)).toMatchObject({ stringIndex: null, name: 'C#5', inTune: true });
  });

  it('manual mode: always measures against the chosen string', () => {
    const t = tunerTarget(theory, at(40), standard, 'manual', 1, 440); // low E played, A string chosen
    expect(t).toMatchObject({ stringIndex: 1, name: 'A2', inTune: false });
    expect(t.cents).toBeCloseTo(-500, 6);
  });

  it('follows the concert pitch', () => {
    const t = tunerTarget(theory, 220, standard, 'auto', 0, 442);
    expect(t).toMatchObject({ stringIndex: null, name: 'A3' }); // 220 Hz is A3, no string of the tuning
    expect(t.cents).toBeCloseTo(1200 * Math.log2(220 / 221), 6);
  });
});
