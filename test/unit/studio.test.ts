import { describe, expect, it } from 'vitest';
import { takeOf } from '@/plugins/builtin/studio/take';

describe('a recording in the song', () => {
  const recording = { firstFrame: 1000, frames: 5000, sampleRate: 1000 };

  it('begins where the player heard the song begin: after the count-in and the way through the air', () => {
    // the microphone runs since second 1, the song begins at second 3, its sound arrives 0.12 s later
    expect(takeOf(recording, 3, 0.12)).toEqual({ offset: 2120, length: 2880 });
  });

  it('never begins before the microphone did', () => {
    expect(takeOf(recording, 0.5, 0)).toEqual({ offset: 0, length: 5000 });
  });

  it('is none when it was stopped in the count-in, or at once', () => {
    expect(takeOf(recording, 8, 0)).toBeUndefined();
    expect(takeOf(recording, 5.9, 0)).toBeUndefined();
  });
});
