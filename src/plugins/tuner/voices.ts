import type { StringVoice } from './pluck';

/**
 * How each instrument's strings sound when tapped: steel strings ring long and bright, nylon and gut are
 * darker and shorter, bowed instruments are heard pizzicato (how they are often tuned), the banjo twangs.
 * Body resonances give each one its colour.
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

export const VOICES: Record<string, StringVoice> = {
  'guitar-6': STEEL_GUITAR,
  'guitar-7': { ...STEEL_GUITAR, decay: 3.5, brightness: 0.62 },
  'guitar-12': { ...STEEL_GUITAR, brightness: 0.8 },
  ukulele: { decay: 1.6, brightness: 0.42, pickPosition: 0.2, body: [{ frequency: 320, q: 1.8, gain: 5 }] },
  'bass-4': { decay: 4, brightness: 0.38, pickPosition: 0.18, body: [{ frequency: 70, q: 1, gain: 5 }] },
  'bass-5': { decay: 4, brightness: 0.38, pickPosition: 0.18, body: [{ frequency: 60, q: 1, gain: 5 }] },
  violin: {
    decay: 0.9,
    brightness: 0.55,
    pickPosition: 0.28,
    body: [
      { frequency: 280, q: 2, gain: 6 },
      { frequency: 470, q: 2, gain: 5 },
      { frequency: 3000, q: 1, gain: 4 },
    ],
  },
  viola: {
    decay: 1.1,
    brightness: 0.5,
    pickPosition: 0.28,
    body: [
      { frequency: 230, q: 2, gain: 6 },
      { frequency: 380, q: 2, gain: 5 },
    ],
  },
  cello: {
    decay: 1.8,
    brightness: 0.45,
    pickPosition: 0.3,
    body: [
      { frequency: 110, q: 1.8, gain: 6 },
      { frequency: 200, q: 1.8, gain: 5 },
    ],
  },
  cavaquinho: { decay: 1.4, brightness: 0.82, pickPosition: 0.12, body: [{ frequency: 420, q: 1.6, gain: 5 }] },
  mandolin: {
    decay: 1.3,
    brightness: 0.88,
    pickPosition: 0.1,
    body: [
      { frequency: 400, q: 1.6, gain: 5 },
      { frequency: 3200, q: 1, gain: 3 },
    ],
  },
  balalaika: { decay: 1.3, brightness: 0.8, pickPosition: 0.12, body: [{ frequency: 380, q: 1.8, gain: 5 }] },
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
