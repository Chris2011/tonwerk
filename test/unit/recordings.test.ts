import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createPitchDetector } from '@/analysis/pitch';
import { centsBetween, midiToFrequency, parseNote } from '@/theory/notes';
import { readWav, writeWav } from '../fixtures/wav';

/**
 * Real recordings as fixtures: every `test/fixtures/recordings/<name>_<note>_<cents>.wav` must be detected
 * as that note within ±1 cent of the given deviation (measured with a reference tuner; 0 when in tune).
 * See test/fixtures/recordings/README.md. Without recordings the test is skipped.
 */
const DIR = join(__dirname, '../fixtures/recordings');
const NAME = /^.+_([A-Ga-g][#b]?-?\d)_([+-]?\d+(?:\.\d+)?)\.wav$/;
const recordings = readdirSync(DIR).filter((f) => f.toLowerCase().endsWith('.wav'));

const WINDOW = 4096;
const HOP = 2048;
const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1]!;

/** Median pitch of one second after the attack (the pluck itself is noisy). */
function measure(samples: Float32Array, sampleRate: number): number {
  const detect = createPitchDetector(WINDOW, sampleRate);
  const start = Math.round(0.3 * sampleRate);
  const end = Math.min(samples.length, start + sampleRate);
  const found: number[] = [];
  for (let at = start; at + WINDOW <= end; at += HOP) {
    const pitch = detect(samples.subarray(at, at + WINDOW));
    if (pitch) {
      found.push(pitch.frequency);
    }
  }
  if (!found.length) {
    throw new Error('No pitch found');
  }
  return median(found);
}

describe('WAV fixtures', () => {
  it('reads what it writes', () => {
    const wav = readWav(writeWav([0, 0.5, -0.5, 0.25], 48000));
    expect(wav).toMatchObject({ sampleRate: 48000, channels: 1 });
    expect(Array.from(wav.samples)).toEqual([0, 0.5, -0.5, 0.25].map((v) => expect.closeTo(v, 3)));
  });
});

describe('real recordings', () => {
  if (!recordings.length) {
    it.skip('no recordings in test/fixtures/recordings yet', () => {});
  }

  for (const file of recordings) {
    it(`${file}: right note, within ±1 cent`, () => {
      const match = NAME.exec(file);
      expect(match, `name must be <name>_<note>_<cents>.wav, e.g. guitar-a-string_A2_-12.wav`).not.toBeNull();
      const midi = parseNote(match![1]!);
      expect(midi, `unknown note ${match![1]}`).toBeDefined();
      const expected = Number(match![2]);

      const { samples, sampleRate } = readWav(readFileSync(join(DIR, file)));
      const frequency = measure(samples, sampleRate);
      expect(Math.abs(centsBetween(frequency, midiToFrequency(midi!)) - expected)).toBeLessThanOrEqual(1);
    });
  }
});
