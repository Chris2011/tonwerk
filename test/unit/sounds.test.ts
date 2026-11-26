import { describe, expect, it } from 'vitest';
import { BANK, chooseSample } from '@/plugins/sounds/sampleSets';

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
    expect(chooseSample('piano', 60, bank)).toEqual({ url: 'c4.mp3', rate: 1 });
    expect(chooseSample('piano', 61, bank)).toEqual({ url: 'c4.mp3', rate: 2 ** (1 / 12) });
    expect(chooseSample('piano', 62, bank)).toEqual({ url: 'eb4.mp3', rate: 2 ** (-1 / 12) });
    expect(chooseSample('organ', 60, bank)).toBeUndefined();
  });
});
