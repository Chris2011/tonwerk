import { describe, expect, it } from 'vitest';
import { trackName } from '@/plugins/builtin/studio/importAudio';

describe('importing audio files', () => {
  it('names the track after the file', () => {
    expect(trackName({ name: 'Bass take 3.wav' })).toBe('Bass take 3');
    expect(trackName({ name: 'my.song.final.mp3' })).toBe('my.song.final');
    expect(trackName({ name: '.wav' })).toBe('.wav');
  });
});
