import type * as AlphaTabModule from '@coderline/alphatab';
import type { model } from '@coderline/alphatab';
import type { Project } from '@/plugin-api';
import { projectToScore, withHyphens } from './projectToScore';
import { writeGp5 } from './writeGp5';
import { writeGpx } from './writeGpx';
import { writeMusicXml } from './writeMusicXml';

/** The files alphaTab writes from a score. */
export type ScoreTarget = 'gp7' | 'gp5' | 'gpx' | 'alphatex' | 'midi' | 'musicxml';

/**
 * A project as a file written from its alphaTab score: Guitar Pro 7, alphaTex and MIDI (type 1) by alphaTab; Guitar Pro
 * 5, GPX (alphaTab's GP7 score in Guitar Pro 6's container) and MusicXML by our own writers. Goes through `projectToScore`, so what
 * a score cannot hold stays behind (audio, effects, automation).
 * Two hands stay on two staves but in GP5, whose tracks have one, and in MIDI, which has none.
 * shortcut: MIDI notes come out on a sixteenth grid like the score; write MIDI from the notes themselves when a song
 * with finer timing must keep it.
 */
export async function writeProject(project: Project, as: ScoreTarget): Promise<Uint8Array<ArrayBuffer>> {
  const alphaTab = await import('@coderline/alphatab');
  const score = projectToScore(alphaTab, project, as === 'gp5' || as === 'midi' ? undefined : 'played');
  const settings = new alphaTab.Settings();
  if (as === 'gp7' || as === 'gpx') {
    const gp7 = new Uint8Array(new alphaTab.exporter.Gp7Exporter().export(withHyphens(score), settings));
    return as === 'gpx' ? writeGpx(gp7) : gp7;
  }
  if (as === 'gp5') {
    return writeGp5(alphaTab, score);
  }
  if (as === 'musicxml') {
    return new TextEncoder().encode(writeMusicXml(alphaTab, score));
  }
  if (as === 'alphatex') {
    return new TextEncoder().encode(new alphaTab.exporter.AlphaTexExporter().exportToString(withHyphens(score), settings));
  }
  const file = new alphaTab.midi.MidiFile();
  file.format = alphaTab.midi.MidiFileFormat.MultiTrack;
  new alphaTab.midi.MidiFileGenerator(score, settings, new alphaTab.midi.AlphaSynthMidiFileHandler(file, true)).generate();
  addKeys(alphaTab, file, score);
  addWords(alphaTab, file, score);
  return new Uint8Array(file.toBinary());
}

/** The keys of the song as MIDI's key signatures (FF 59), which alphaTab does not write. */
function addKeys(alphaTab: typeof AlphaTabModule, file: InstanceType<typeof AlphaTabModule.midi.MidiFile>, score: model.Score): void {
  class KeySignature extends alphaTab.midi.MidiEvent {
    constructor(
      tick: number,
      private sharps: number,
      private minor: number,
    ) {
      super(0, tick, 0x59 as AlphaTabModule.midi.MidiEventType);
    }
    override writeTo(out: Parameters<AlphaTabModule.midi.MidiEvent['writeTo']>[0]): void {
      [0xff, 0x59, 2, this.sharps & 0xff, this.minor].forEach((byte) => out.writeByte(byte));
    }
  }
  const bars = score.tracks.flatMap((t) => t.staves).find((staff) => !staff.isPercussion)?.bars ?? [];
  let before = '';
  bars.forEach(({ keySignature, keySignatureType }, i) => {
    const key = `${keySignature} ${keySignatureType}`;
    if (key !== before) {
      file.addEvent(new KeySignature(score.masterBars[i]!.start, keySignature, keySignatureType));
      before = key;
    }
  });
}

/** The first verse of the first part that has words, as MIDI's lyrics (FF 05), a syllable a note; a MIDI file has one singer. */
function addWords(alphaTab: typeof AlphaTabModule, file: InstanceType<typeof AlphaTabModule.midi.MidiFile>, score: model.Score): void {
  class Syllable extends alphaTab.midi.MidiEvent {
    constructor(
      track: number,
      tick: number,
      private text: Uint8Array,
    ) {
      super(track, tick, 0x05 as AlphaTabModule.midi.MidiEventType);
    }
    override writeTo(out: Parameters<AlphaTabModule.midi.MidiEvent['writeTo']>[0]): void {
      // under 128 bytes the length is one byte
      [0xff, 0x05, this.text.length, ...this.text].forEach((byte) => out.writeByte(byte));
    }
  }
  const beatsOf = (track: model.Track) => track.staves.flatMap((s) => s.bars.flatMap((b) => b.voices.flatMap((v) => v.beats)));
  const singer = score.tracks.find((track) => beatsOf(track).some((beat) => beat.lyrics?.[0]));
  for (const beat of singer ? beatsOf(singer) : []) {
    const words = beat.lyrics?.[0];
    if (words) {
      const text = new TextEncoder().encode(words.slice(0, 30));
      file.addEvent(new Syllable(singer!.index, beat.absolutePlaybackStart, text));
    }
  }
}
