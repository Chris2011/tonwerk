import { AppError, pitchShift, stretch } from '@/plugin-api';
import { denoise } from './denoise';
import { normaliseDb, peakOf, soundRanges } from './analyse';
import { notesOf, pitchTrack, shiftPitch, shiftsOf } from './tune';

/** Samples, one array a channel. */
export type Sound = readonly Float32Array[];

/** Fades where quiet was cut away (seconds): no click where the parts meet. */
const EDGE_S = 0.005;

/** One channel of all of them. */
export function monoOf(channels: Sound): Float32Array {
  const mono = new Float32Array(channels[0]?.length ?? 0);
  channels.forEach((c) => c.forEach((v, i) => (mono[i]! += v / channels.length)));
  return mono;
}

/** The tools that need no song around them: each gives new samples, those given stay as they are. */
export const soundTools = {
  /** Its loudest sample at `targetDb`; silence stays silence. */
  normalise(channels: Sound, _rate: number, targetDb = -1): Float32Array[] {
    const gain = 10 ** (normaliseDb(peakOf(channels), targetDb) / 20);
    return channels.map((c) => c.map((v) => v * gain));
  },
  /** Backwards. */
  reverse: (channels: Sound): Float32Array[] => channels.map((c) => c.slice().reverse()),
  /** Slower or faster at the same pitch: `percent` of its speed. */
  tempo(channels: Sound, rate: number, percent: number): Float32Array[] {
    if (!(percent >= 50 && percent <= 200)) {
      throw new AppError('audio-tools.invalid', 'Tempo goes from 50 to 200 %');
    }
    return channels.map((c) => stretch(c, 100 / percent, rate));
  },
  /** Higher or lower, as long as before. */
  pitch(channels: Sound, rate: number, semitones: number): Float32Array[] {
    if (!(semitones >= -12 && semitones <= 12) || semitones === 0) {
      throw new AppError('audio-tools.invalid', 'From −12 to 12 semitones, not 0');
    }
    return channels.map((c) => pitchShift(c, semitones, rate));
  },
  /** Pauses quieter than `thresholdDb` and longer than half a second cut down to 0.3 seconds. */
  pauses(channels: Sound, rate: number, thresholdDb = -50): Float32Array[] {
    const ranges = soundRanges(channels, rate, { thresholdDb, minSilenceMs: 500, padMs: 150 });
    if (!ranges.length) {
      throw new AppError('audio-tools.allSilent', 'Silent all through');
    }
    const fade = Math.round(EDGE_S * rate);
    return channels.map((c) => {
      const out = new Float32Array(ranges.reduce((sum, r) => sum + r.end - r.start, 0));
      let at = 0;
      for (const { start, end } of ranges) {
        const length = end - start;
        for (let i = 0; i < length; i++) {
          const into = start === 0 ? 1 : i / fade;
          const outOf = end === c.length ? 1 : (length - 1 - i) / fade;
          out[at + i] = c[start + i]! * Math.min(1, into, outOf);
        }
        at += length;
      }
      return out;
    });
  },
  /**
   * Steady noise up to `db` quieter – hiss, hum. It is learned from `sample`: only noise (`pure`), or any sound, whose
   * quiet moments then tell.
   */
  async denoise(channels: Sound, rate: number, db = 12, sample = { sound: channels, pure: false }): Promise<Float32Array[]> {
    if (!(db > 0 && db <= 40)) {
      throw new AppError('audio-tools.invalid', 'Up to 40 dB quieter');
    }
    return denoise(channels, rate, db, sample);
  },
  /** Sung notes `amount` (0 … 1) of the way to the nearest semitone. */
  tune(channels: Sound, rate: number, amount = 1): Float32Array[] {
    if (!(amount >= 0 && amount <= 1)) {
      throw new AppError('audio-tools.invalid', 'An amount from 0 to 1');
    }
    const track = pitchTrack(monoOf(channels), rate);
    const notes = notesOf(track);
    if (!notes.length) {
      throw new AppError('audio-tools.noNotes', 'No sung notes heard');
    }
    const shifts = shiftsOf(track, notes, amount);
    return channels.map((c) => shiftPitch(c, rate, track, shifts));
  },
};
