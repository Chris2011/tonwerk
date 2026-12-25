import type { Instrument, NoteToPlay } from '@/plugin-api';
import type { PresetSound } from './presetSound';
import type { Region } from './readSoundFont';

/** Room for chords: a font's samples are recorded as loud as they go. */
const LEVEL = 0.5;
/** Quieter than this nothing is heard (−100 dB, where the format's envelopes end). */
const FLOOR_DB = 100;
/** A bound note fades in this fast (seconds), and begins this far into its sample: past the stroke. */
const BOUND = { attack: 0.04, skip: 0.08 };
/** A finger on a string, where the font has no plucked sound: as good as gone after a quarter of a second. */
const PLUCKED = { attack: 0, hold: 0, decay: 1.5, sustain: FLOOR_DB };
const fromDb = (db: number) => 10 ** (db / 20);

/** The envelope of a region for one key: hold and decay in seconds, as the keyboard shortens them. */
function envelopeAt(region: Region, pitch: number) {
  const { envelope: e, holdPerKey, decayPerKey } = region;
  return { ...e, hold: e.hold * 2 ** (((60 - pitch) * holdPerKey) / 1200), decay: e.decay * 2 ** (((60 - pitch) * decayPerKey) / 1200) };
}
type Envelope = ReturnType<typeof envelopeAt>;

/** How loud an envelope is `t` seconds after its note began (0 … 1), and what it does there. */
export function levelAt(e: Envelope, t: number): { level: number; phase: 'rise' | 'stay' | 'fall' } {
  const attacked = t - e.delay;
  if (attacked < 0) {
    return { level: 0, phase: 'stay' };
  }
  if (attacked < e.attack) {
    return { level: attacked / e.attack, phase: 'rise' };
  }
  const falling = attacked - e.attack - e.hold;
  // the time of the decay is that of a fall to silence, wherever it stops
  const lengthOfFall = (e.decay * e.sustain) / FLOOR_DB;
  if (falling <= 0 || !e.sustain) {
    return { level: 1, phase: 'stay' };
  }
  return falling < lengthOfFall
    ? { level: fromDb((-FLOOR_DB * falling) / e.decay), phase: 'fall' }
    : { level: fromDb(-e.sustain), phase: 'stay' };
}

/** How loud a velocity is, 0 … 1. */
export function shareAt({ velocityCurve: curve }: Pick<Region, 'velocityCurve'>, velocity: number): number {
  const next = curve?.findIndex(([v]) => v >= velocity) ?? -1;
  if (!curve || next < 0) {
    return (velocity / 127) ** 2;
  }
  const [to, share] = curve[next]!;
  const [from, before] = curve[next - 1] ?? [to, share];
  return to > from ? before + ((share - before) * (velocity - from)) / (to - from) : share;
}

interface Voice {
  source: AudioBufferSourceNode;
  /** Only for cutting it off; its envelope goes on underneath. */
  fade: AudioParam;
  begins: number;
  ends: number;
  /** The group that cuts it off. */
  cutBy: number;
}

/**
 * An instrument on a sound of a SoundFont: every note with its samples, loops, envelope, filter and place. `plucked`:
 * the sound for plucked notes of an instrument that is bowed.
 */
export function createFontInstrument(sound: PresetSound, ctx: BaseAudioContext, out: AudioNode, plucked?: PresetSound): Instrument {
  const voices = new Set<Voice>();
  /** How many notes a key has played, for samples that take turns. */
  const turns = new Map<number, number>();
  let silent = -Infinity;
  let gone = false;
  // live, all of it ahead, so that keys sound at once; an export has loaded what it needs
  if (!('startRendering' in ctx)) {
    void sound.load(ctx).catch(() => {});
    void plucked?.load(ctx).catch(() => {});
  }

  function cut(voice: Voice, at: number): void {
    if (voice.ends > at) {
      voice.fade.setTargetAtTime(0, at, 0.005);
      voice.ends = at + 0.05;
      voice.source.stop(voice.ends);
    }
  }

  /** One sample of a note. Gives back how to let go of it. */
  function voiceOf(
    region: Region,
    buffer: AudioBuffer,
    { pitch, velocity, time, how }: Omit<NoteToPlay, 'duration'>,
  ): (at: number) => void {
    const e = {
      ...envelopeAt(region, pitch),
      ...(how === 'plucked' && PLUCKED),
      ...(how === 'bound' && { delay: 0, attack: BOUND.attack }),
    };
    const peak = LEVEL * region.gain * (1 - (region.velocityTrack ?? 1) * (1 - shareAt(region, velocity)));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 2 ** (((pitch - region.root) * region.centsPerKey + region.cents) / 1200);
    if (region.loop) {
      source.loop = true;
      source.loopStart = region.loopStart;
      source.loopEnd = region.loopEnd;
    }
    const amp = ctx.createGain();
    const { gain } = amp;
    gain.setValueAtTime(0, time);
    gain.setValueAtTime(0, time + e.delay);
    gain.linearRampToValueAtTime(peak, time + e.delay + e.attack);
    const falls = time + e.delay + e.attack + e.hold;
    if (e.sustain) {
      gain.setValueAtTime(peak, falls);
      gain.exponentialRampToValueAtTime(peak * fromDb(-e.sustain), falls + (e.decay * e.sustain) / FLOOR_DB);
    }
    const fade = ctx.createGain();
    const nodes: AudioNode[] = [amp, fade];
    if (region.filter) {
      const { frequency, resonance } = region.filter;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = Math.min(frequency, ctx.sampleRate / 2);
      filter.Q.value = resonance;
      nodes.push(filter);
    }
    if (region.pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = region.pan;
      nodes.push(panner);
    }
    [...nodes, out].reduce((from: AudioNode, to) => from.connect(to), source);
    // a sample too short to have a stroke only loops one wave
    source.start(time, region.offset + (how === 'bound' && buffer.duration > BOUND.skip * 4 ? BOUND.skip : 0));

    const voice: Voice = { source, fade: fade.gain, begins: time, ends: Infinity, cutBy: region.cutBy ?? region.group };
    voices.add(voice);
    source.onended = () => {
      voices.delete(voice);
      nodes.at(-1)!.disconnect();
    };
    return (at) => {
      if (region.whole || voice.ends <= at) {
        return;
      }
      const { level, phase } = levelAt(e, at - time);
      gain.cancelScheduledValues(at);
      // the slope it was on goes on to here: cancelling took its end away
      if (phase === 'rise') {
        gain.linearRampToValueAtTime(peak * level, at);
      } else if (phase === 'fall') {
        gain.exponentialRampToValueAtTime(peak * level, at);
      } else {
        gain.setValueAtTime(peak * level, at);
      }
      // the release falls evenly in dB: 100 dB in its time
      gain.setTargetAtTime(0, at, Math.max(0.005, e.release / Math.log(fromDb(FLOOR_DB))));
      voice.ends = at + Math.max(0.05, e.release);
      source.stop(voice.ends);
    };
  }

  function start(given: Omit<NoteToPlay, 'duration'>): (at: number) => void {
    const pizzicato = given.how === 'plucked' && !!plucked?.parts(given.pitch, given.velocity)?.length;
    const from = pizzicato ? plucked : sound;
    // that sound is a plucked one by itself
    const note = pizzicato ? { ...given, how: undefined } : given;
    let off = Infinity;
    let releases: ((at: number) => void)[] | undefined;
    const release = () => off < Infinity && releases?.forEach((letGo) => letGo(off));
    const play = () => {
      const turn = turns.get(note.pitch) ?? 0;
      turns.set(note.pitch, turn + 1);
      const die = Math.random();
      const parts = (from.parts(note.pitch, note.velocity) ?? []).filter(
        ({ region: r }) => (!r.turn || turn % r.turn.of === r.turn.at - 1) && (!r.chance || (r.chance[0] <= die && die < r.chance[1])),
      );
      const groups = new Set(parts.map((p) => p.region.group).filter(Boolean));
      voices.forEach((v) => groups.has(v.cutBy) && v.begins < note.time && cut(v, note.time));
      releases = parts.map(({ region, buffer }) => voiceOf(region, buffer, note));
      release();
    };
    if (from.parts(note.pitch, note.velocity)) {
      play();
    } else {
      // not here yet (the first key played): as soon as it is, unless the note is over
      void sound.load(ctx, [note.pitch]).then(
        () => !gone && note.time >= silent && off > ctx.currentTime && play(),
        () => {},
      );
    }
    return (at) => {
      off = Math.max(at, note.time);
      release();
    };
  }

  return {
    play: ({ duration, ...note }) => start(note)(note.time + duration),
    hold: start,
    silence(at) {
      silent = at;
      voices.forEach((voice) => cut(voice, at));
    },
    dispose() {
      gone = true;
      voices.forEach(({ source }) => source.stop());
      voices.clear();
    },
  };
}
