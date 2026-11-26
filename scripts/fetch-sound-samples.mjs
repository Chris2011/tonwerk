// Downloads the instrument samples of the sounds plugin into src/plugins/sounds/samples/<set>/<midi>.mp3.
//
// Source: the FluidR3_GM SoundFont rendered to one MP3 per note by the midi-js-soundfonts project,
// https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/ – licence CC BY 3.0 (credited in NOTICE and
// docs/wiki/credits-and-legal.md). Only every third semitone is fetched; the notes between are played by
// shifting the nearest sample (src/plugins/sounds/sampleSets.ts).
// Usage: node scripts/fetch-sound-samples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM';

/** Sample set → General MIDI instrument and the MIDI notes to fetch. */
const SETS = {
  // C2 … C7 in minor thirds.
  piano: { instrument: 'acoustic_grand_piano', notes: Array.from({ length: 21 }, (_, i) => 36 + 3 * i) },
};

// The source names notes with flats: Db3, Eb2 …
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const noteName = (midi) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

let bytes = 0;
for (const [set, { instrument, notes }] of Object.entries(SETS)) {
  const dir = new URL(`../src/plugins/sounds/samples/${set}/`, import.meta.url);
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
