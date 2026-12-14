import { describe, expect, it } from 'vitest';
import { normaliseDb, peakOf, soundRanges } from '@/plugins/builtin/audio-tools/analyse';
import { pitchShift, stretch } from '@/audio/stretch';
import { attacksOf, slicesOf } from '@/plugins/builtin/audio-tools/quantise';
import { beatsOf, bpmOf } from '@/plugins/builtin/audio-tools/beats';
import { notesOf, pitchTrack, shiftPitch, shiftsOf } from '@/plugins/builtin/audio-tools/tune';
import { PPQ, timelineOf } from '@/plugin-api';

it('finds the peak over all channels, and the gain that brings it to a target', () => {
  expect(peakOf([Float32Array.of(0.1, -0.5), Float32Array.of(0.25)])).toBe(0.5);
  expect(normaliseDb(0.5, -1)).toBeCloseTo(-1 + 6.0206, 3);
  expect(normaliseDb(0, -1)).toBe(0);
});

it('finds the sound between pauses, closes short gaps and keeps a little room around it', () => {
  const rate = 1000;
  // sound 100–300 ms, a short gap, 400–500 ms, a long gap, 1000–1100 ms
  const audio = new Float32Array(1200);
  for (const [a, b] of [
    [100, 300],
    [400, 500],
    [1000, 1100],
  ]) {
    audio.fill(0.5, a, b);
  }
  expect(soundRanges([audio], rate, { thresholdDb: -40, minSilenceMs: 250, padMs: 20 })).toEqual([
    { start: 80, end: 520 },
    { start: 980, end: 1120 },
  ]);
  expect(soundRanges([new Float32Array(500)], rate)).toEqual([]);
});

describe('stretch and pitch', () => {
  const rate = 8000;
  const sine = (hz: number, seconds: number) =>
    Float32Array.from({ length: rate * seconds }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));
  /** The frequency, from the zero crossings in the middle (the edges fade). */
  const hzOf = (audio: Float32Array) => {
    const part = audio.subarray(Math.round(audio.length * 0.2), Math.round(audio.length * 0.8));
    let crossings = 0;
    for (let i = 1; i < part.length; i++) {
      if (part[i - 1]! < 0 !== part[i]! < 0) {
        crossings++;
      }
    }
    return crossings / 2 / (part.length / rate);
  };

  it('makes audio longer or shorter and keeps its pitch', () => {
    const slower = stretch(sine(220, 1), 1.5, rate);
    expect(slower.length).toBe(12_000);
    expect(hzOf(slower)).toBeCloseTo(220, -1);
    const faster = stretch(sine(220, 1), 0.75, rate);
    expect(faster.length).toBe(6000);
    expect(hzOf(faster)).toBeCloseTo(220, -1);
  });

  it('makes audio higher or lower and keeps its length', () => {
    const up = pitchShift(sine(220, 1), 12, rate);
    expect(up.length).toBe(rate);
    expect(hzOf(up)).toBeCloseTo(440, -1);
    expect(hzOf(pitchShift(sine(220, 1), -5, rate))).toBeCloseTo(220 * 2 ** (-5 / 12), -1);
  });
});

describe('on the beat', () => {
  const rate = 8000;
  // at 120 BPM a beat is 500 ms: notes a little early and late
  const timeline = timelineOf({ ppq: PPQ, tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [] });

  it('hears where plucked notes begin', () => {
    const fine = 48_000;
    const audio = new Float32Array(fine * 2);
    // plucks that die away before the next one, as a string does
    for (const at of [0.02, 0.48, 1.03, 1.51]) {
      for (let i = 0; i < 0.45 * fine; i++) {
        audio[Math.round(at * fine) + i] = Math.sin((2 * Math.PI * 330 * i) / fine) * Math.exp(-i / (0.05 * fine));
      }
    }
    const found = attacksOf([audio], fine).map((at) => at / fine);
    expect(found[0]).toBe(0);
    // the first pluck counts as the start; the others within 15 ms
    expect(found.slice(1).map((s, i) => Math.abs(s - [0.48, 1.03, 1.51][i]!) < 0.015)).toEqual([true, true, true]);
  });

  it('puts each piece on the nearest beat, ending where the next one begins', () => {
    const attacks = [0, 0.48 * rate, 1.03 * rate].map(Math.round);
    expect(slicesOf(attacks, 2 * rate, rate, 0, 'beat', timeline)).toEqual([
      { offset: 0, length: 3840, tick: 0 },
      { offset: 3840, length: 4000, tick: PPQ },
      { offset: 8240, length: 7760, tick: PPQ * 2 },
    ]);
  });
});

describe('smart tempo', () => {
  // a player at about 100 BPM, a little early and late, slowing to 90 in the second half
  const played = Array.from({ length: 16 }, (_, i) => i).reduce<number[]>((at, i) => {
    const beat = i < 8 ? 0.6 : 60 / 90;
    return [...at, (at.at(-1) ?? 0.25 - beat) + beat + (i % 2 ? 0.01 : -0.01)];
  }, []);

  it('follows the beats of a take played without a click, drifting with the player', () => {
    const beats = beatsOf(played);
    expect(beats).toHaveLength(16);
    expect(beats[0]).toBeCloseTo(played[0]!, 6);
    expect(bpmOf(beats[4]! - beats[0]!, 4, 4)).toBeCloseTo(100, -1);
    expect(bpmOf(beats[15]! - beats[11]!, 4, 4)).toBeCloseTo(90, -1);
  });

  it('counts eighths played over the beat as the beat, not as a pulse twice as fast', () => {
    const eighths = Array.from({ length: 32 }, (_, i) => i * (60 / 90 / 2));
    const beats = beatsOf(eighths);
    expect(bpmOf(beats.at(-1)! - beats[0]!, beats.length - 1, 4)).toBeCloseTo(90, 0);
  });

  it('hears no beat in too few attacks, and counts tempo in quarter notes', () => {
    expect(beatsOf([0, 0.5])).toEqual([]);
    expect(bpmOf(2, 4, 4)).toBe(120);
    expect(bpmOf(1, 4, 8)).toBe(120);
  });
});

describe('pitch correction', () => {
  const rate = 16000;
  /** A voice-like tone: `midi` (with cents), a vibrato of `depth` semitones, for `seconds`. */
  const sing = (midi: number, seconds: number, depth = 0) => {
    const out = new Float32Array(Math.round(seconds * rate));
    let phase = 0;
    out.forEach((_, i) => {
      const hz = 440 * 2 ** ((midi - 69 + depth * Math.sin((2 * Math.PI * 5 * i) / rate)) / 12);
      phase += (2 * Math.PI * hz) / rate;
      out[i] = 0.5 * Math.sin(phase) + 0.2 * Math.sin(2 * phase);
    });
    return out;
  };
  const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]!;

  it('hears two notes with a pause between, each at its pitch', () => {
    const voice = new Float32Array(rate * 1.4);
    voice.set(sing(57.3, 0.5), 0);
    voice.set(sing(64, 0.5), rate * 0.8);
    const notes = notesOf(pitchTrack(voice, rate));
    expect(notes).toHaveLength(2);
    expect(notes[0]!.midi).toBeCloseTo(57.3, 1);
    expect(notes[1]!.midi).toBeCloseTo(64, 1);
  });

  it('pulls a sharp note to the semitone, and a moved one a semitone further, its length kept', () => {
    const voice = sing(57.3, 0.6);
    const track = pitchTrack(voice, rate);
    const notes = notesOf(track);
    const tuned = shiftPitch(voice, rate, track, shiftsOf(track, notes, 1));
    expect(tuned).toHaveLength(voice.length);
    expect(median(pitchTrack(tuned, rate).filter((m) => m !== null))).toBeCloseTo(57, 1);
    const moved = shiftPitch(voice, rate, track, shiftsOf(track, notes, 1, [{ move: 1 }]));
    expect(median(pitchTrack(moved, rate).filter((m) => m !== null))).toBeCloseTo(58, 1);
  });

  it('takes the vibrato out when straightened, and keeps it when not', () => {
    const voice = sing(60, 0.8, 0.5);
    const track = pitchTrack(voice, rate);
    const notes = notesOf(track);
    const spread = (audio: Float32Array) => {
      const pitches = pitchTrack(audio, rate)
        .slice(10, -10)
        .filter((m) => m !== null);
      return Math.max(...pitches) - Math.min(...pitches);
    };
    expect(spread(shiftPitch(voice, rate, track, shiftsOf(track, notes, 1, [{ straighten: 0 }])))).toBeGreaterThan(0.7);
    expect(spread(shiftPitch(voice, rate, track, shiftsOf(track, notes, 1, [{ straighten: 1 }])))).toBeLessThan(0.4);
  });

  it('leaves audio alone where nothing moves', () => {
    const voice = sing(60, 0.3);
    const same = shiftPitch(voice, rate, pitchTrack(voice, rate), new Float32Array(30));
    expect(Math.max(...same.map((v, i) => Math.abs(v - voice[i]!)))).toBeLessThan(1e-5);
  });
});
