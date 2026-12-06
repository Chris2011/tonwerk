import { describe, expect, it } from 'vitest';
import { createChroma, recognizeChord } from '@/analysis/chroma';
import { createOnsetDetector } from '@/analysis/onset';
import { createPitchDetector } from '@/analysis/pitch';
import { createGuitarListener, LOWEST_BASS_NOTE, type Heard } from '@/plugins/builtin/play-guitar/listener';
import { pluckedString, SAMPLE_RATE, whiteNoise } from '../fixtures/signals';

const PITCH = { window: 4096, hop: 2048 };
const CHROMA = { window: 8192, hop: 4096 };
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const samples = (ms: number) => Math.round((ms / 1000) * SAMPLE_RATE);

/**
 * `length` ms with a little noise and the strings (MIDI notes) plucked at their times (ms), a strum 8 ms per string;
 * `damped`: each pluck stops the one before (a line played on one string, or muted), else everything rings on.
 */
function guitar(length: number, plucks: { at: number; notes: number[] }[], damped = false): Float32Array {
  const out = whiteNoise(samples(length), 0.003);
  plucks.forEach(({ at, notes }, p) => {
    const until = damped && plucks[p + 1] ? samples(plucks[p + 1]!.at) : out.length;
    notes.forEach((midi, k) => {
      const start = samples(at + k * 8);
      pluckedString(hz(midi), until - start, { seed: p * 10 + k + 1 }).forEach((v, i) => (out[start + i]! += v * 0.5));
    });
  });
  return out;
}

/**
 * What the listener hears in a signal, through the same analyses the worklets run, block by block – as the guitar's,
 * or as the bass' (notes only, down to B0).
 */
function listen(signal: Float32Array, instrument: 'guitar' | 'bass' = 'guitar'): Heard[] {
  const heard: Heard[] = [];
  const listener = createGuitarListener({
    pitchWindowS: PITCH.window / SAMPLE_RATE,
    chromaWindowS: CHROMA.window / SAMPLE_RATE,
    ...(instrument === 'guitar' ? { recognizeChord } : { lowestNote: LOWEST_BASS_NOTE }),
    heard: (event) => heard.push(event),
  });
  const onsets = createOnsetDetector(SAMPLE_RATE);
  const pitch = createPitchDetector(PITCH.window, SAMPLE_RATE);
  const chroma = createChroma(CHROMA.window, SAMPLE_RATE);
  for (let end = 128; end <= signal.length; end += 128) {
    const time = end / SAMPLE_RATE;
    onsets.push(signal.subarray(end - 128, end)).forEach((o) => listener.onset({ time: o.sample / SAMPLE_RATE }));
    if (end >= PITCH.window && end % PITCH.hop === 0) {
      const found = pitch(signal.subarray(end - PITCH.window, end));
      listener.pitch({ time, frequency: found?.frequency ?? null, clarity: found?.clarity ?? 0 });
    }
    if (end >= CHROMA.window && end % CHROMA.hop === 0) {
      listener.chroma({ time, chroma: Array.from(chroma(signal.subarray(end - CHROMA.window, end))) });
    }
  }
  return heard;
}
const at = (event: Heard) => Math.round(event.time * 1000);

describe('play-guitar listener', () => {
  it('hears single notes – low E to the high strings – with their pitch, at their onset', () => {
    const notes = [40, 45, 55, 64, 71];
    const heard = listen(
      guitar(
        3200,
        notes.map((midi, k) => ({ at: 300 + k * 550, notes: [midi] })),
      ),
    );
    expect(heard.map((h) => (h.kind === 'note' ? h.pitch : h.kind))).toEqual(notes);
    heard.forEach((h, k) => expect(Math.abs(at(h) - (300 + k * 550))).toBeLessThanOrEqual(8));
  });

  it('hears strummed chords as chords: E minor, A minor, C, G, D', () => {
    const chords = {
      Em: { notes: [40, 47, 52, 55, 59, 64], classes: [4, 7, 11] },
      Am: { notes: [45, 52, 57, 60, 64], classes: [9, 0, 4] },
      C: { notes: [48, 52, 55, 60, 64], classes: [0, 4, 7] },
      G: { notes: [43, 47, 50, 55, 59, 67], classes: [7, 11, 2] },
      D: { notes: [50, 57, 62, 66], classes: [2, 6, 9] },
    };
    const heard = listen(
      guitar(
        4200,
        Object.values(chords).map(({ notes }, k) => ({ at: 300 + k * 750, notes })),
      ),
    );
    expect(heard.map((h) => (h.kind === 'chord' ? [...h.pitchClasses].sort((a, b) => a - b) : h.kind))).toEqual(
      Object.values(chords).map(({ classes }) => [...classes].sort((a, b) => a - b)),
    );
    // a strum's onset is within its strings (8 ms apart)
    heard.forEach((h, k) => expect(Math.abs(at(h) - (300 + k * 750) - 20)).toBeLessThanOrEqual(25));
  });

  it('keeps up with eighths at 120 BPM (each note stopping the one before), the same note again, a chord between', () => {
    const plucks = [
      { at: 300, notes: [52] },
      { at: 550, notes: [52] },
      { at: 800, notes: [55] },
      { at: 1050, notes: [57] },
      { at: 1300, notes: [45, 52, 57, 60, 64] },
      { at: 2100, notes: [64] },
    ];
    expect(listen(guitar(2800, plucks, true)).map((h) => (h.kind === 'note' ? h.pitch : h.kind))).toEqual([52, 52, 55, 57, 'chord', 64]);
  });

  it('takes notes ringing into each other for a chord (shortcut: one pitch at a time until polyphonic detection)', () => {
    const heard = listen(
      guitar(1200, [
        { at: 300, notes: [52] },
        { at: 550, notes: [55] },
      ]),
    );
    expect(heard.map((h) => h.kind)).toEqual(['note', 'chord']);
  });

  it('hears nothing in hiss', () => {
    expect(listen(whiteNoise(samples(2000), 0.02))).toEqual([]);
  });
});

describe('play-guitar listener for the bass', () => {
  it('hears single notes – the low B of a five-string to the G string – with their pitch, at their onset', () => {
    const notes = [23, 28, 33, 38, 43, 50];
    const heard = listen(
      guitar(
        3700,
        notes.map((midi, k) => ({ at: 300 + k * 550, notes: [midi] })),
        true,
      ),
      'bass',
    );
    expect(heard.map((h) => (h.kind === 'note' ? h.pitch : h.kind))).toEqual(notes);
    heard.forEach((h, k) => expect(Math.abs(at(h) - (300 + k * 550))).toBeLessThanOrEqual(8));
  });

  it('keeps up with eighths at 120 BPM on the E string, the same note again', () => {
    const notes = [28, 28, 31, 33, 35, 28];
    const plucks = notes.map((midi, k) => ({ at: 300 + k * 250, notes: [midi] }));
    expect(listen(guitar(2200, plucks, true), 'bass').map((h) => (h.kind === 'note' ? h.pitch : h.kind))).toEqual(notes);
  });

  it('hears no chords: a strum without one clear pitch is no note', () => {
    expect(listen(guitar(1500, [{ at: 300, notes: [40, 47, 52, 55, 59, 64] }]), 'bass')).toEqual([]);
  });

  it('hears nothing in hiss', () => {
    expect(listen(whiteNoise(samples(2000), 0.02), 'bass')).toEqual([]);
  });
});
