import type { Project } from '@/plugin-api';
import { projectToScore } from './projectToScore';
import { writeMusicXml } from './writeMusicXml';

/** The files alphaTab writes from a score. */
export type ScoreTarget = 'gp7' | 'alphatex' | 'midi' | 'musicxml';

/**
 * A project as a file written from its alphaTab score: Guitar Pro 7, alphaTex, MIDI (type 1) by alphaTab, MusicXML by
 * our own writer. Goes through `projectToScore`, so what
 * a score cannot hold stays behind (audio, effects, automation).
 * shortcut: MIDI notes come out on a sixteenth grid like the score; write MIDI from the notes themselves when a song
 * with finer timing must keep it.
 */
export async function writeProject(project: Project, as: ScoreTarget): Promise<Uint8Array<ArrayBuffer>> {
  const alphaTab = await import('@coderline/alphatab');
  const score = projectToScore(alphaTab, project);
  const settings = new alphaTab.Settings();
  if (as === 'gp7') {
    return new Uint8Array(new alphaTab.exporter.Gp7Exporter().export(score, settings));
  }
  if (as === 'musicxml') {
    return new TextEncoder().encode(writeMusicXml(alphaTab, score));
  }
  if (as === 'alphatex') {
    return new TextEncoder().encode(new alphaTab.exporter.AlphaTexExporter().exportToString(score, settings));
  }
  const file = new alphaTab.midi.MidiFile();
  file.format = alphaTab.midi.MidiFileFormat.MultiTrack;
  new alphaTab.midi.MidiFileGenerator(score, settings, new alphaTab.midi.AlphaSynthMidiFileHandler(file, true)).generate();
  return new Uint8Array(file.toBinary());
}
