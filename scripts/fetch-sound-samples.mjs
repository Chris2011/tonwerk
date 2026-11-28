// Downloads the instrument samples of the sounds plugin into src/plugins/builtin/sounds/samples/<set>/<midi>.mp3.
//
// Source: the FluidR3_GM SoundFont rendered to one MP3 per note by the midi-js-soundfonts project,
// https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/ – licence CC BY 3.0 (credited in NOTICE and
// docs/wiki/credits-and-legal.md). Strings: the notes of the tunings; piano: every third semitone. Notes between
// are played by shifting the nearest sample (src/plugins/builtin/sounds/sampleSets.ts). After fetching, measure the string
// samples again and update OFFSETS there (test/e2e/soundSamples.spec.ts fails when they are off). Not used:
// `pizzicato_strings` is an ensemble whose pitch wanders by 15–40 cents – useless as a tuning reference.
// Usage: node scripts/fetch-sound-samples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM';

/** Sample set → General MIDI instrument and the MIDI notes to fetch. */
const SETS = {
  steel: {
    instrument: 'acoustic_guitar_steel',
    notes: [35, 38, 39, 40, 43, 44, 45, 47, 49, 50, 52, 54, 55, 56, 57, 58, 59, 62, 63, 64, 67],
  },
  nylon: { instrument: 'acoustic_guitar_nylon', notes: [60, 64, 67, 69] },
  bass: { instrument: 'electric_bass_finger', notes: [23, 28, 33, 38, 43] },
  banjo: { instrument: 'banjo', notes: [48, 50, 55, 59, 62, 67, 69] },
  // C2 … C7 in minor thirds.
  piano: { instrument: 'acoustic_grand_piano', notes: Array.from({ length: 21 }, (_, i) => 36 + 3 * i) },
};

// The source names notes with flats: Db3, Eb2 …
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const noteName = (midi) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

let bytes = 0;
for (const [set, { instrument, notes }] of Object.entries(SETS)) {
  const dir = new URL(`../src/plugins/builtin/sounds/samples/${set}/`, import.meta.url);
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
