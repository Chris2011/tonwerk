// Downloads the string samples of the tuner plugin into src/plugins/tuner/samples/<set>/<note>.mp3.
//
// Source: the FluidR3_GM SoundFont rendered to one MP3 per note by the midi-js-soundfonts project,
// https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/ – licence CC BY 3.0 (credited in NOTICE and
// docs/wiki/credits-and-legal.md). Only the notes of the tunings are fetched; other notes are played by
// shifting the nearest sample (src/plugins/tuner/sampleBank.ts). Not used: `pizzicato_strings` is an ensemble whose
// pitch wanders by 15–40 cents – useless as a tuning reference. After fetching, measure the samples again and
// update OFFSETS in sampleBank.ts (test/e2e/tunerSamples.spec.ts fails when they are off).
// Usage: node scripts/fetch-tuner-samples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM';

/** Sample set → General MIDI instrument and the MIDI notes needed (from src/theory/tunings.ts). */
const SETS = {
  steel: {
    instrument: 'acoustic_guitar_steel',
    notes: [35, 38, 39, 40, 43, 44, 45, 47, 49, 50, 52, 54, 55, 56, 57, 58, 59, 62, 63, 64, 67],
  },
  nylon: { instrument: 'acoustic_guitar_nylon', notes: [60, 64, 67, 69] },
  bass: { instrument: 'electric_bass_finger', notes: [23, 28, 33, 38, 43] },
  banjo: { instrument: 'banjo', notes: [48, 50, 55, 59, 62, 67, 69] },
};

// The source names notes with flats: Db3, Eb2 …
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const noteName = (midi) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

let bytes = 0;
for (const [set, { instrument, notes }] of Object.entries(SETS)) {
  const dir = new URL(`../src/plugins/tuner/samples/${set}/`, import.meta.url);
  mkdirSync(dir, { recursive: true });
  for (const midi of notes) {
    const url = `${BASE}/${instrument}-mp3/${noteName(midi)}.mp3`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`${url}: HTTP ${response.status}`);
    }
    const data = new Uint8Array(await response.arrayBuffer());
    // Files are named by MIDI number, so the app needs no note-name parsing.
    writeFileSync(new URL(`${midi}.mp3`, dir), data);
    bytes += data.length;
  }
  console.log(`${set}: ${notes.length} samples`);
}
console.log(`done, ${(bytes / 1024).toFixed(0)} KB`);
