import { describe, expect, it } from 'vitest';
import { createOnsetDetector } from '@/analysis/onset';
import { createPitchDetector } from '@/analysis/pitch';
import { createPitchNotes, type HeardNote, NOTE_CLARITY, type Traced } from '@/plugins/builtin/play-along/pitchNotes';
import { SAMPLE_RATE, sungVowel, whiteNoise } from '../fixtures/signals';

const PITCH = { window: 4096, hop: 2048 };
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const samples = (ms: number) => Math.round((ms / 1000) * SAMPLE_RATE);

/** `length` ms of a quiet room and these notes (MIDI) sung at their times for their lengths (ms). */
function singing(length: number, notes: { at: number; length: number; midi: number }[]): Float32Array {
  const out = whiteNoise(samples(length), 0.001);
  notes.forEach(({ at, length: ms, midi }, k) => {
    const start = samples(at);
    sungVowel(hz(midi), samples(ms), { seed: k + 1 }).forEach((v, i) => (out[start + i]! += v));
  });
  return out;
}

/** What the listener hears and traces in a signal, through the analyses the worklets run, block by block. */
function listen(signal: Float32Array, range = { lowest: 36, highest: 84 }): { heard: HeardNote[]; traced: Traced[]; clarity: Traced[] } {
  const heard: HeardNote[] = [];
  const traced: Traced[] = [];
  /** The clarity of each window, at its end. */
  const clarity: Traced[] = [];
  const listener = createPitchNotes({
    pitchWindowS: PITCH.window / SAMPLE_RATE,
    ...range,
    heard: (note) => heard.push(note),
    traced: (point) => traced.push(point),
  });
  const onsets = createOnsetDetector(SAMPLE_RATE);
  const pitch = createPitchDetector(PITCH.window, SAMPLE_RATE);
  for (let end = 128; end <= signal.length; end += 128) {
    onsets.push(signal.subarray(end - 128, end)).forEach(() => listener.onset());
    if (end >= PITCH.window && end % PITCH.hop === 0) {
      const window = signal.subarray(end - PITCH.window, end);
      const found = pitch(window);
      const rms = Math.sqrt(window.reduce((s, v) => s + v * v, 0) / window.length);
      clarity.push({ time: end / SAMPLE_RATE, pitch: found?.clarity ?? 0 });
      listener.pitch({ time: end / SAMPLE_RATE, frequency: found?.frequency ?? null, clarity: found?.clarity ?? 0, rms });
    }
  }
  return { heard, traced, clarity };
}
const ms = (note: HeardNote) => Math.round(note.time * 1000);

describe('notes from the pitch of one voice (play-vocals, play-other)', () => {
  it('hears a sung melody: each note with its pitch, near its start – despite the vibrato', () => {
    const melody = [60, 62, 64, 67, 57].map((midi, k) => ({ at: 300 + k * 600, length: 500, midi }));
    const { heard, clarity } = listen(singing(3600, melody));
    expect(heard.map((n) => n.pitch)).toEqual(melody.map((n) => n.midi));
    heard.forEach((n, k) => expect(Math.abs(ms(n) - melody[k]!.at)).toBeLessThanOrEqual(60));
    // a window inside a held vowel is clear enough: the threshold leaves room for a real voice
    const window = PITCH.window / SAMPLE_RATE;
    const inside = clarity.filter((c) => melody.some((n) => c.time - window > n.at / 1000 && c.time < (n.at + n.length) / 1000));
    expect(Math.min(...inside.map((c) => c.pitch!))).toBeGreaterThan(NOTE_CLARITY);
  });

  it('a note sung on legato into the next is two notes; the same pitch again after a breath too', () => {
    const { heard } = listen(
      singing(2600, [
        { at: 200, length: 600, midi: 64 },
        { at: 800, length: 600, midi: 67 }, // straight on
        { at: 1600, length: 600, midi: 67 }, // after a breath
      ]),
    );
    expect(heard.map((n) => n.pitch)).toEqual([64, 67, 67]);
  });

  it('traces every frame: the pitch while singing, null in silence', () => {
    const { traced } = listen(singing(1500, [{ at: 400, length: 600, midi: 69 }]));
    const during = traced.filter((p) => p.time > 0.55 && p.time < 0.95);
    expect(during.length).toBeGreaterThan(5);
    during.forEach((p) => expect(Math.abs(p.pitch! - 69)).toBeLessThan(0.5));
    expect(traced.filter((p) => p.time > 1.2).every((p) => p.pitch === null)).toBe(true);
  });

  it('hears only notes in the range of the instrument', () => {
    const low = singing(1200, [{ at: 200, length: 600, midi: 31 }]);
    expect(listen(low).heard).toEqual([]);
    expect(listen(low, { lowest: 28, highest: 108 }).heard.map((n) => n.pitch)).toEqual([31]);
  });

  it('hears nothing in a quiet room', () => {
    expect(listen(whiteNoise(samples(1500), 0.001)).heard).toEqual([]);
  });
});
