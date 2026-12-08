/**
 * Test signals for pitch detection, generated so the tests need no audio files.
 * A seeded random generator keeps the noise the same on every run.
 */
export const SAMPLE_RATE = 48000;

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32 - 0.5;
  };
}

export function sine(frequency: number, length: number, amplitude = 0.5, phase = 0.3): Float32Array {
  return Float32Array.from({ length }, (_, i) => amplitude * Math.sin(phase + (2 * Math.PI * frequency * i) / SAMPLE_RATE));
}

/**
 * A plucked-string-like tone: harmonics 1–8 with a weak fundamental (as from a guitar pickup or a phone
 * microphone at low notes), a decay, and optional noise.
 */
export function pluckedString(frequency: number, length: number, { noise = 0.01, seed = 1 } = {}): Float32Array {
  const amplitudes = [0.35, 1, 0.7, 0.5, 0.35, 0.25, 0.15, 0.1];
  const rnd = random(seed);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    amplitudes.forEach((a, k) => {
      const n = k + 1;
      v += a * Math.exp(-t * (1.5 + n)) * Math.sin(n * 0.7 + 2 * Math.PI * n * frequency * t);
    });
    out[i] = 0.2 * v + noise * rnd();
  }
  return out;
}

export function whiteNoise(length: number, amplitude = 0.3, seed = 7): Float32Array {
  const rnd = random(seed);
  return Float32Array.from({ length }, () => 2 * amplitude * rnd());
}

/**
 * A low string as a phone or a SoundFont records it: almost no fundamental, weak odd partials, a strong
 * octave. Half the period then looks periodic too – the classic octave error of pitch detectors.
 */
export function weakFundamental(frequency: number, length: number): Float32Array {
  const amplitudes = [0.05, 1, 0.2, 0.35, 0.1, 0.15];
  return Float32Array.from({ length }, (_, i) =>
    amplitudes.reduce((v, a, k) => v + 0.25 * a * Math.sin(k + 2 * Math.PI * (k + 1) * frequency * (i / SAMPLE_RATE)), 0),
  );
}

/**
 * Drum hits of our own, generated: a kick (a sine falling from 150 to 50 Hz), a snare (a 190 Hz body and a burst of
 * noise, a little dulled), a hi-hat (noise with its lows taken away, short) and a tom (a sine falling from 220 to
 * 130 Hz with a little noise). `length` samples each.
 */
export function drumHit(drum: 'kick' | 'snare' | 'hihat' | 'tom', length: number, seed = 1): Float32Array {
  const rnd = random(seed);
  const out = new Float32Array(length);
  let phase = 0;
  let low = 0;
  let previous = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const noise = rnd();
    if (drum === 'kick' || drum === 'tom') {
      const [from, to] = drum === 'kick' ? [150, 50] : [220, 130];
      phase += (2 * Math.PI * (to + (from - to) * Math.exp(-t * 25))) / SAMPLE_RATE;
      out[i] = Math.exp(-t * 8) * (0.8 * Math.sin(phase) + (drum === 'tom' ? 0.05 * noise : 0));
    } else if (drum === 'snare') {
      low += 0.08 * (noise - low);
      out[i] = 0.35 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 18) + 1.6 * low * Math.exp(-t * 14);
    } else {
      out[i] = 0.5 * (noise - previous) * Math.exp(-t * 35);
      previous = noise;
    }
  }
  return out;
}

/**
 * A sung vowel ("ah"), generated: ten harmonics shaped like the vowel's formants, a vibrato of 5.5 Hz and a third of a
 * semitone, soft breath noise, and a short fade in and out – `length` samples.
 */
export function sungVowel(frequency: number, length: number, { vibrato = 1 / 3, seed = 1 } = {}): Float32Array {
  const amplitudes = [1, 0.8, 0.9, 0.5, 0.3, 0.25, 0.2, 0.12, 0.08, 0.05];
  const rnd = random(seed);
  const fade = Math.min(length / 4, SAMPLE_RATE * 0.03);
  const out = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (2 * Math.PI * frequency * 2 ** ((vibrato / 12) * Math.sin(2 * Math.PI * 5.5 * t))) / SAMPLE_RATE;
    const level = Math.min(1, i / fade, (length - i) / fade);
    out[i] = level * (0.12 * amplitudes.reduce((v, a, k) => v + a * Math.sin((k + 1) * phase + k), 0) + 0.01 * rnd());
  }
  return out;
}
