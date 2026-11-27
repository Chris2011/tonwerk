// Writes the format fixtures that alphaTab can make from our own alphaTex (MASTERPLAN P3): `node scripts/make-format-fixtures.mjs`.
import { readFileSync, writeFileSync } from 'node:fs';
import * as alphaTab from '@coderline/alphatab';

const settings = new alphaTab.Settings();
const importer = new alphaTab.importer.AlphaTexImporter();
importer.initFromString(readFileSync('test/fixtures/alphatex/riff.atex', 'utf8'), settings);
const score = importer.readScore();

writeFileSync('test/fixtures/guitarpro/riff.gp', new alphaTab.exporter.Gp7Exporter().export(score, settings));
console.log('test/fixtures/guitarpro/riff.gp');

const midi = new alphaTab.midi.MidiFile();
midi.format = alphaTab.midi.MidiFileFormat.MultiTrack;
new alphaTab.midi.MidiFileGenerator(score, settings, new alphaTab.midi.AlphaSynthMidiFileHandler(midi, true)).generate();
writeFileSync('test/fixtures/midi/riff.mid', midi.toBinary());
console.log('test/fixtures/midi/riff.mid');
