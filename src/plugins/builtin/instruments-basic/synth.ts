import type { Instrument, InstrumentType, NoteToPlay } from '@/plugin-api';

/** The sound of the synth: what can be turned. */
export const SYNTH_DEFAULTS = {
  /** 0 sawtooth, 1 square, 2 triangle, 3 sine. */
  wave: 0,
  /** Filter: where it begins to cut (Hz), how much it rings, how far the envelope opens it (Hz). */
  cutoff: 900,
  resonance: 3,
  envelope: 2500,
  /** Loudness over a note (seconds; sustain 0 … 1). */
  attack: 0.005,
  decay: 0.25,
  sustain: 0.6,
  release: 0.25,
};
const WAVES: OscillatorType[] = ['sawtooth', 'square', 'triangle', 'sine'];
/** Each note this loud at the most: chords do not clip. */
const LEVEL = 0.2;
/** A bound note swells this fast (seconds), and its filter does not open again. */
const BOUND_S = 0.03;

const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** A subtractive synthesizer: an oscillator, a low-pass filter that opens and closes, an envelope. One voice a note. */
function createSynth(ctx: BaseAudioContext, out: AudioNode, given?: Readonly<Record<string, number>>): Instrument {
  const p = { ...SYNTH_DEFAULTS, ...given };
  const voices = new Set<{ osc: OscillatorNode; amp: GainNode; ends: number }>();

  /** A voice from `time` on; it sounds until let go of. */
  function start({ pitch, velocity, time, how }: Omit<NoteToPlay, 'duration'>): (at: number) => void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    osc.type = WAVES[p.wave] ?? 'sawtooth';
    osc.frequency.value = hz(pitch);
    filter.type = 'lowpass';
    filter.Q.value = p.resonance;
    const level = LEVEL * (velocity / 127) ** 2;
    // filter and loudness share the shape: up, then down to the sustain
    const shapes = [
      [filter.frequency, p.cutoff, p.cutoff + p.envelope * (velocity / 127)],
      [amp.gain, 0, level],
    ] as const;
    const attack = how === 'bound' ? BOUND_S : p.attack;
    // a plucked string does not go on sounding
    const sustain = how === 'plucked' ? 0 : p.sustain;
    for (const [param, low, high] of shapes) {
      const held = low + (high - low) * sustain;
      param.setValueAtTime(how === 'bound' && param !== amp.gain ? held : low, time);
      param.linearRampToValueAtTime(how === 'bound' ? held : high, time + attack);
      param.setTargetAtTime(held, time + attack, p.decay / 3);
    }
    osc.connect(filter).connect(amp).connect(out);
    osc.start(time);
    const voice = { osc, amp, ends: Infinity };
    voices.add(voice);
    osc.onended = () => {
      voices.delete(voice);
      amp.disconnect();
    };
    return (at) => {
      const off = Math.max(at, time + attack);
      // and away after the note
      shapes.forEach(([param, low]) => param.setTargetAtTime(low, off, p.release / 3));
      voice.ends = off + p.release * 5;
      osc.stop(voice.ends);
    };
  }

  return {
    play: ({ duration, ...note }: NoteToPlay) => start(note)(note.time + duration),
    hold: start,
    silence(at) {
      for (const voice of voices) {
        if (voice.ends > at) {
          voice.amp.gain.cancelScheduledValues(at);
          voice.amp.gain.setTargetAtTime(0, at, 0.005);
          voice.ends = at + 0.05;
          voice.osc.stop(voice.ends);
        }
      }
    },
    dispose() {
      voices.forEach(({ osc }) => osc.stop());
      voices.clear();
    },
  };
}

export const synth: InstrumentType = { id: 'instruments-basic.synth', name: 'instruments-basic.synth', create: createSynth };
