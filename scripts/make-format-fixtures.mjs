// Writes the format fixtures from our own alphaTex riff (MASTERPLAN P3): `node scripts/make-format-fixtures.mjs`.
// - guitarpro/riff.gp (Guitar Pro 7) and midi/riff.mid: alphaTab's own exporters,
// - guitarpro/riff.gpx (Guitar Pro 6): alphaTab's GPIF XML from the .gp, in a GPX container ("BCFS", written here),
// - guitarpro/riff.gp5 (Guitar Pro 5.00): a small binary writer of our own, for the plain things the riff uses (notes
//   with string and fret, rests, dotted values, dead notes, one guitar track).
// Guitar Pro 5 and 6 are reverse-engineered formats; the files are checked by reading them back with alphaTab (the
// unit tests expect the same notes as the alphaTex original).
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import * as alphaTab from '@coderline/alphatab';

const settings = new alphaTab.Settings();
const importer = new alphaTab.importer.AlphaTexImporter();
importer.initFromString(readFileSync('test/fixtures/alphatex/riff.atex', 'utf8'), settings);
const score = importer.readScore();

const write = (path, bytes) => {
  writeFileSync(path, bytes);
  console.log(path);
};

const gp7 = new alphaTab.exporter.Gp7Exporter().export(score, settings);
write('test/fixtures/guitarpro/riff.gp', gp7);

const midi = new alphaTab.midi.MidiFile();
midi.format = alphaTab.midi.MidiFileFormat.MultiTrack;
new alphaTab.midi.MidiFileGenerator(score, settings, new alphaTab.midi.AlphaSynthMidiFileHandler(midi, true)).generate();
write('test/fixtures/midi/riff.mid', midi.toBinary());

// --- Guitar Pro 6 (.gpx) ---------------------------------------------------------------------------------------

/** One file out of a ZIP (the .gp), found through the central directory. */
function unzip(zip, name) {
  const view = Buffer.from(zip);
  const end = view.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let at = view.readUInt32LE(end + 16);
  for (let i = 0; i < view.readUInt16LE(end + 10); i++) {
    const nameLength = view.readUInt16LE(at + 28);
    const entry = view.toString('utf8', at + 46, at + 46 + nameLength);
    if (entry === name) {
      const local = view.readUInt32LE(at + 42);
      const start = local + 30 + view.readUInt16LE(local + 26) + view.readUInt16LE(local + 28);
      const data = view.subarray(start, start + view.readUInt32LE(at + 20));
      return view.readUInt16LE(at + 10) === 8 ? inflateRawSync(data) : data;
    }
    at += 46 + nameLength + view.readUInt16LE(at + 30) + view.readUInt16LE(at + 32);
  }
  throw new Error(`${name} not in the ZIP`);
}

/**
 * A GPX container without compression ("BCFS"): 4096-byte sectors; sector 1 holds the file entry (type 2, name, size,
 * the list of its sectors ending with 0), the file's data follows from sector 2.
 */
function bcfs(name, data) {
  const SECTOR = 4096;
  const sectors = Math.ceil(data.length / SECTOR);
  const body = Buffer.alloc(SECTOR * (2 + sectors));
  const entry = SECTOR;
  body.writeInt32LE(2, entry);
  body.write(name, entry + 4, 'ascii');
  body.writeInt32LE(data.length, entry + 140);
  for (let i = 0; i < sectors; i++) {
    body.writeInt32LE(2 + i, entry + 148 + 4 * i);
  }
  Buffer.from(data).copy(body, 2 * SECTOR);
  return Buffer.concat([Buffer.from('BCFS', 'ascii'), body]);
}

write('test/fixtures/guitarpro/riff.gpx', bcfs('score.gpif', unzip(gp7, 'Content/score.gpif')));

// --- Guitar Pro 5 (.gp5) ---------------------------------------------------------------------------------------

class Writer {
  bytes = [];
  byte(v) {
    this.bytes.push(v & 0xff);
  }
  bytesOf(values) {
    values.forEach((v) => this.byte(v));
  }
  int16(v) {
    this.byte(v);
    this.byte(v >> 8);
  }
  int32(v) {
    for (let i = 0; i < 4; i++) {
      this.byte(v >> (8 * i));
    }
  }
  /** A string in a field of fixed size, after its length byte. */
  fixed(text, size) {
    this.byte(text.length);
    this.bytesOf([...Buffer.from(text.padEnd(size, '\0'), 'latin1')].slice(0, size));
  }
  /** Size + 1 as int, the length as byte, the text. */
  intByte(text) {
    this.int32(text.length + 1);
    this.fixed(text, text.length);
  }
  /** Size as int, the text. */
  int(text) {
    this.int32(text.length);
    this.bytesOf([...Buffer.from(text, 'latin1')]);
  }
}

const DURATIONS = { 1: -2, 2: -1, 4: 0, 8: 1, 16: 2, 32: 3, 64: 4 };

function gp5(song) {
  const w = new Writer();
  w.fixed('FICHIER GUITAR PRO v5.00', 30);
  // title, subtitle, artist, album, words, music, copyright, tab, instructions
  for (const text of [song.title, '', song.artist, '', '', '', '', '', '']) {
    w.intByte(text);
  }
  w.int32(0); // notice lines
  w.int32(0); // lyrics track
  for (let i = 0; i < 5; i++) {
    w.int32(0);
    w.int('');
  }
  w.bytesOf(new Array(28).fill(0)); // page size and margins
  w.int16(0); // header and footer flags
  for (let i = 0; i < 10; i++) {
    w.intByte(''); // header and footer templates
  }
  w.intByte(''); // tempo name
  w.int32(song.tempo);
  w.int32(0); // key
  w.byte(0); // octave
  const tracks = song.tracks;
  for (let port = 0; port < 4; port++) {
    for (let channel = 0; channel < 16; channel++) {
      const track = tracks.find((t) => port === 0 && t.playbackInfo.primaryChannel === channel);
      w.int32(track ? track.playbackInfo.program : 0);
      w.bytesOf([13, 8, 0, 0, 0, 0, 0, 0]); // volume, balance, chorus, reverb, phase, tremolo, 2 blank
    }
  }
  for (let i = 0; i < 19; i++) {
    w.int16(-1); // musical directions (coda, segno …): none
  }
  w.int32(0); // master reverb
  w.int32(song.masterBars.length);
  w.int32(tracks.length);
  song.masterBars.forEach((bar, i) => {
    const meter = i === 0 ? 3 : 0;
    w.byte(meter);
    if (meter) {
      w.byte(bar.timeSignatureNumerator);
      w.byte(bar.timeSignatureDenominator);
      w.bytesOf([2, 2, 2, 2]); // beaming
    }
    w.byte(0); // alternate endings
    w.byte(0); // triplet feel
    w.byte(0);
  });
  for (const track of tracks) {
    const staff = track.staves[0];
    w.byte(0); // flags
    w.fixed(track.name, 40);
    w.int32(staff.tuning.length);
    for (let i = 0; i < 7; i++) {
      w.int32(staff.tuning[i] ?? 0); // top string first
    }
    w.int32(1); // MIDI port
    w.int32(track.playbackInfo.primaryChannel + 1);
    w.int32(track.playbackInfo.secondaryChannel + 1);
    w.int32(24); // frets
    w.int32(staff.capo);
    w.bytesOf([255, 0, 0, 0]); // colour
    w.byte(3); // tab and notation
    w.bytesOf([0, 0, 0, 0]);
    w.int32(0); // clef from the tuning
    w.int32(0);
    w.int32(0);
    w.bytesOf(new Array(10).fill(0));
    w.byte(0);
    w.byte(0);
    w.bytesOf(new Array(16).fill(0)); // sound bank (RSE)
  }
  song.masterBars.forEach((_, b) => {
    for (const track of tracks) {
      const staff = track.staves[0];
      // the line of a note on the tab, 0 for the top string (alphaTab counts strings from the lowest, 1)
      const line = (note) => staff.tuning.length - note.string;
      w.byte(0);
      const beats = staff.bars[b].voices[0].beats;
      w.int32(beats.length);
      for (const beat of beats) {
        w.byte((beat.dots ? 1 : 0) | (beat.isRest ? 64 : 0));
        if (beat.isRest) {
          w.byte(2); // a rest, not an empty beat
        }
        w.byte(DURATIONS[beat.duration]);
        w.byte(beat.notes.reduce((mask, note) => mask | (1 << (6 - line(note))), 0)); // bit 6 = top string
        for (const note of [...beat.notes].sort((a, c) => line(a) - line(c))) {
          w.byte(32); // note type and fret follow
          w.byte(note.isDead ? 3 : 1);
          w.byte(note.fret);
          w.byte(0);
        }
        w.int16(0); // beaming and ottava
      }
      w.int32(0); // second voice: no beats
    }
  });
  return new Uint8Array(w.bytes);
}

write('test/fixtures/guitarpro/riff.gp5', gp5(score));
