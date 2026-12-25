import { AppError, levelGain, type Instrument, type InstrumentType, type NoteToPlay } from '@/plugin-api';
import { BANK, chooseSample, loadSample, readySample, type SampleSet } from './sampleSets';

/** How fast a note fades when its key is let go of (seconds): a finger back on the string, a damper. */
const RELEASE_S = 0.08;
/** A bound note – a hammer-on – begins this far into its recording, past the stroke, and fades in this fast (seconds). */
const BOUND = { skip: 0.04, attack: 0.02 };
/** Plucked short, with the hand on the string (seconds). */
const PLUCKED_S = 0.15;

const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Loudness per recording, measured once: a soft recording is not a soft note. */
const gains = new WeakMap<AudioBuffer, number>();
function gainOf(buffer: AudioBuffer): number {
  const gain = gains.get(buffer) ?? levelGain(buffer.getChannelData(0), buffer.sampleRate);
  gains.set(buffer, gain);
  return gain;
}

/** An instrument on recordings: each note from the nearest one, shifted to its pitch. */
function createSampler(set: SampleSet, ctx: BaseAudioContext, out: AudioNode): Instrument {
  const voices = new Set<{ source: AudioBufferSourceNode; amp: GainNode; ends: number }>();
  let silent = -Infinity;
  let gone = false;
  // all of them ahead, so that keys played live sound at once
  BANK[set]?.forEach((url) => void loadSample(ctx, url).catch(() => {}));

  /** A voice from `time` on; it rings until let go of, or its recording ends. */
  function start({ pitch, velocity, time, how }: Omit<NoteToPlay, 'duration'>): (at: number) => void {
    const sample = chooseSample(set, hz(pitch));
    let off = Infinity;
    let voice: { source: AudioBufferSourceNode; amp: GainNode; ends: number } | undefined;
    const release = () => {
      if (voice && off < voice.ends) {
        voice.amp.gain.setTargetAtTime(0, off, RELEASE_S);
        voice.ends = off + RELEASE_S * 8;
        voice.source.stop(voice.ends);
      }
    };
    const sound = (buffer: AudioBuffer) => {
      const source = ctx.createBufferSource();
      const amp = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = sample!.rate;
      const loud = gainOf(buffer) * (velocity / 127) ** 2;
      source.connect(amp).connect(out);
      if (how === 'bound') {
        amp.gain.setValueAtTime(0, time);
        amp.gain.linearRampToValueAtTime(loud, time + BOUND.attack);
        source.start(time, BOUND.skip);
      } else {
        amp.gain.value = loud;
        source.start(time);
      }
      voice = { source, amp, ends: Infinity };
      const made = voice;
      voices.add(made);
      source.onended = () => {
        voices.delete(made);
        amp.disconnect();
      };
      release();
    };
    const ready = sample && readySample(sample.url);
    if (ready) {
      sound(ready);
    } else if (sample) {
      // not here yet (the first key played): as soon as it is, unless the note is over
      void loadSample(ctx, sample.url).then(
        (buffer) => !gone && time >= silent && off > ctx.currentTime && sound(buffer),
        () => {},
      );
    }
    return (at) => {
      off = Math.max(how === 'plucked' ? Math.min(at, time + PLUCKED_S) : at, time);
      release();
    };
  }

  return {
    play: ({ duration, ...note }) => start(note)(note.time + duration),
    hold: start,
    silence(at) {
      silent = at;
      for (const voice of voices) {
        if (voice.ends > at) {
          voice.amp.gain.cancelScheduledValues(at);
          voice.amp.gain.setTargetAtTime(0, at, 0.005);
          voice.ends = at + 0.05;
          voice.source.stop(voice.ends);
        }
      }
    },
    dispose() {
      gone = true;
      voices.forEach(({ source }) => source.stop());
      voices.clear();
    },
  };
}

const programs = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** The recorded instruments for the tracks of the studio, and the General MIDI programs they stand in for. */
export const SAMPLERS: readonly InstrumentType[] = (
  [
    ['piano', 'piano', programs(0, 7)],
    ['guitar', 'steel', programs(24, 31)],
    ['bass', 'bass', programs(32, 39)],
    ['banjo', 'banjo', [105]],
    ['ukulele', 'nylon', []],
  ] as const
).map(([id, set, gm]) => ({
  id: `sounds.${id}`,
  name: `sounds.instruments.${id}`,
  programs: gm,
  async prepare(ctx, pitches) {
    const urls = new Set([...pitches].flatMap((pitch) => chooseSample(set, hz(pitch))?.url ?? []));
    try {
      await Promise.all([...urls].map((url) => loadSample(ctx, url)));
    } catch {
      throw new AppError('sounds.notLoaded', 'A recording of the instrument could not be loaded');
    }
  },
  create: (ctx, out) => createSampler(set, ctx, out),
}));
