import type { Instrument, InstrumentType, NoteToPlay } from '@/plugin-api';

/** What a drum is made of: a tone that falls in pitch, and noise through a filter. */
interface Drum {
  /** The tone: from `from` to `to` Hz, gone after `decay` seconds; none without `from`. */
  tone?: { from: number; to: number; decay: number; level: number };
  noise?: { filter: BiquadFilterType; hz: number; decay: number; level: number };
}

const KICK: Drum = { tone: { from: 150, to: 45, decay: 0.45, level: 1 } };
const SNARE: Drum = {
  tone: { from: 220, to: 160, decay: 0.12, level: 0.5 },
  noise: { filter: 'bandpass', hz: 2200, decay: 0.2, level: 0.8 },
};
const CLOSED_HAT: Drum = { noise: { filter: 'highpass', hz: 7500, decay: 0.05, level: 0.4 } };
const OPEN_HAT: Drum = { noise: { filter: 'highpass', hz: 7000, decay: 0.35, level: 0.35 } };
const CRASH: Drum = { noise: { filter: 'highpass', hz: 4500, decay: 1.3, level: 0.4 } };
const RIDE: Drum = { noise: { filter: 'bandpass', hz: 6500, decay: 0.8, level: 0.25 } };
const CLAP: Drum = { noise: { filter: 'bandpass', hz: 1200, decay: 0.15, level: 0.9 } };
const tom = (hz: number): Drum => ({ tone: { from: hz * 1.6, to: hz, decay: 0.35, level: 0.8 } });

/** General MIDI drums (note numbers), as far as the kit has them; others click like a closed hi-hat. */
export const GM_KIT: Record<number, Drum> = {
  35: KICK,
  36: KICK,
  37: { noise: { filter: 'bandpass', hz: 3000, decay: 0.04, level: 0.6 } },
  38: SNARE,
  39: CLAP,
  40: SNARE,
  41: tom(80),
  42: CLOSED_HAT,
  43: tom(95),
  44: CLOSED_HAT,
  45: tom(115),
  46: OPEN_HAT,
  47: tom(135),
  48: tom(155),
  49: CRASH,
  50: tom(180),
  51: RIDE,
  52: CRASH,
  53: RIDE,
  55: CRASH,
  57: CRASH,
  59: RIDE,
};

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
/** A second of white noise, made once for each context. */
function noiseOf(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    // a fixed sequence instead of Math.random: the same song always sounds – and exports – the same
    let seed = 1;
    buffer.getChannelData(0).forEach((_, i, data) => {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    });
    noises.set(ctx, buffer);
  }
  return buffer;
}

/** Drums made of tones and noise, no recordings needed: a kit by General MIDI note numbers. */
function createDrums(ctx: BaseAudioContext, out: AudioNode): Instrument {
  const sounding = new Set<{ node: AudioScheduledSourceNode; gain: GainNode; ends: number }>();
  const start = (node: AudioScheduledSourceNode, gain: GainNode, time: number, decay: number, level: number) => {
    gain.gain.setValueAtTime(level, time);
    gain.gain.setTargetAtTime(0, time + 0.002, decay / 4);
    const ends = time + decay * 1.5;
    node.start(time);
    node.stop(ends);
    const item = { node, gain, ends };
    sounding.add(item);
    node.onended = () => {
      sounding.delete(item);
      gain.disconnect();
    };
  };
  return {
    play({ pitch, velocity, time }: NoteToPlay) {
      const drum = GM_KIT[pitch] ?? CLOSED_HAT;
      const loud = 0.5 * (velocity / 127) ** 2;
      if (drum.tone) {
        const { from, to, decay, level } = drum.tone;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.setValueAtTime(from, time);
        osc.frequency.exponentialRampToValueAtTime(to, time + decay / 3);
        osc.connect(gain).connect(out);
        start(osc, gain, time, decay, level * loud);
      }
      if (drum.noise) {
        const { filter: type, hz, decay, level } = drum.noise;
        const noise = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        noise.buffer = noiseOf(ctx);
        filter.type = type;
        filter.frequency.value = hz;
        noise.connect(filter).connect(gain).connect(out);
        start(noise, gain, time, decay, level * loud);
      }
    },
    // a drum sounds as long as it sounds, however long the key is held
    hold(note) {
      this.play({ ...note, duration: 0 });
      return () => {};
    },
    silence(at) {
      for (const { node, gain, ends } of sounding) {
        if (ends > at) {
          gain.gain.cancelScheduledValues(at);
          gain.gain.setTargetAtTime(0, at, 0.005);
          node.stop(at + 0.05);
        }
      }
    },
    dispose() {
      sounding.forEach(({ node }) => node.stop());
      sounding.clear();
    },
  };
}

export const drums: InstrumentType = { id: 'instruments-basic.drums', name: 'instruments-basic.drums', drums: true, create: createDrums };
