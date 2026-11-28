import type { StringVoice } from './pluck';

/**
 * How each instrument's strings sound when computed: instruments without usable recordings (violin family,
 * mandolin, cavaquinho, balalaika) always, the others when their recording cannot be loaded (offline).
 * Bowed instruments are heard pizzicato (how they are often tuned); paired strings shimmer.
 */
const STEEL_GUITAR: StringVoice = {
  decay: 3.2,
  brightness: 0.7,
  pickPosition: 0.13,
  body: [
    { frequency: 100, q: 1.2, gain: 6 },
    { frequency: 210, q: 1.4, gain: 4 },
    { frequency: 2400, q: 0.8, gain: 2 },
  ],
};

const BASS: StringVoice = {
  decay: 3,
  brightness: 0.62,
  pickPosition: 0.12,
  body: [
    { frequency: 110, q: 1, gain: 6 },
    { frequency: 230, q: 1.2, gain: 4 },
    { frequency: 900, q: 1, gain: 2 },
  ],
};

export const VOICES: Record<string, StringVoice> = {
  'guitar-6': STEEL_GUITAR,
  'guitar-7': { ...STEEL_GUITAR, decay: 3.5, brightness: 0.62 },
  'guitar-12': { ...STEEL_GUITAR, brightness: 0.8 },
  ukulele: { decay: 1.6, brightness: 0.42, pickPosition: 0.2, body: [{ frequency: 320, q: 1.8, gain: 5 }] },
  // Bright enough to be heard on small speakers, which cannot play a 41 Hz fundamental.
  'bass-4': BASS,
  'bass-5': BASS,
  violin: {
    decay: 1.2,
    brightness: 0.65,
    pickPosition: 0.2,
    body: [
      { frequency: 280, q: 2, gain: 6 },
      { frequency: 470, q: 2, gain: 5 },
      { frequency: 3000, q: 1, gain: 4 },
    ],
  },
  viola: {
    decay: 1.4,
    brightness: 0.6,
    pickPosition: 0.2,
    body: [
      { frequency: 230, q: 2, gain: 6 },
      { frequency: 380, q: 2, gain: 5 },
    ],
  },
  cello: {
    decay: 2.4,
    brightness: 0.55,
    pickPosition: 0.22,
    body: [
      { frequency: 110, q: 1.8, gain: 6 },
      { frequency: 200, q: 1.8, gain: 5 },
    ],
  },
  cavaquinho: { decay: 1.6, brightness: 0.85, pickPosition: 0.11, body: [{ frequency: 420, q: 1.6, gain: 5 }] },
  mandolin: {
    decay: 1.5,
    chorusCents: 3,
    brightness: 0.88,
    pickPosition: 0.1,
    body: [
      { frequency: 400, q: 1.6, gain: 5 },
      { frequency: 3200, q: 1, gain: 3 },
    ],
  },
  balalaika: { decay: 1.4, brightness: 0.82, pickPosition: 0.12, chorusCents: 2, body: [{ frequency: 380, q: 1.8, gain: 5 }] },
  'banjo-4': {
    decay: 1.1,
    brightness: 0.95,
    pickPosition: 0.09,
    body: [
      { frequency: 520, q: 2.5, gain: 6 },
      { frequency: 2800, q: 1.2, gain: 5 },
    ],
  },
  'banjo-5': {
    decay: 1.1,
    brightness: 0.95,
    pickPosition: 0.09,
    body: [
      { frequency: 520, q: 2.5, gain: 6 },
      { frequency: 2800, q: 1.2, gain: 5 },
    ],
  },
};

export const voiceOf = (instrument: string): StringVoice => VOICES[instrument] ?? STEEL_GUITAR;
