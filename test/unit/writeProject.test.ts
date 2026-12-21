import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { writeProject } from '@/plugins/builtin/alphatab/writeProject';
import { readMidi } from '@/plugins/builtin/format-midi/readMidi';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

const build = { newProject: createProject, newTrack: createTrack };
const bytes = (path: string) => {
  const data = readFileSync(path);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
};
const read = async (name: string, data: ArrayBuffer) => scoreToProject(await readScore({ name, data }), build, { importer: 'test' });
const tabOf = (project: Project) => project.tracks.find((t) => t.kind === 'tab');
const buffer = (written: Uint8Array<ArrayBuffer>) => written.buffer.slice(written.byteOffset, written.byteOffset + written.byteLength);

describe('songs written by alphaTab (save as)', () => {
  it('Guitar Pro 5 → GP7 → read again: the same title, tempo, tuning, bars, strings and frets', async () => {
    const original = await read('riff.gp5', bytes('test/fixtures/guitarpro/riff.gp5'));
    const again = await read('riff.gp', buffer(await writeProject(original, 'gp7')));
    expect([again.title, again.tempoMap[0]!.bpm]).toEqual([original.title, original.tempoMap[0]!.bpm]);
    const [before, after] = [tabOf(original)!, tabOf(again)!];
    expect(after.tuning).toEqual(before.tuning);
    expect(after.measures).toEqual(before.measures);
  });

  it('alphaTex out is alphaTex in', async () => {
    const original = await read('riff.atex', bytes('test/fixtures/alphatex/riff.atex'));
    const again = await read('riff.atex', buffer(await writeProject(original, 'alphatex')));
    expect(tabOf(again)!.measures).toEqual(tabOf(original)!.measures);
  });

  it('MIDI out: the notes of the riff come back from our own reader, on the right pitches', async () => {
    const original = readMidi(bytes('test/fixtures/midi/riff.mid'), build, { importer: 'test', fileName: 'riff.mid' });
    const again = readMidi(buffer(await writeProject(original, 'midi')), build, { importer: 'test', fileName: 'riff.mid' });
    const pitches = (p: Project) =>
      p.tracks.flatMap((t) => (t.kind === 'instrument' ? t.clips.flatMap((c) => c.notes.map((n) => n.pitch)) : []));
    expect(pitches(again)).toEqual(pitches(original));
    expect(again.tempoMap[0]!.bpm).toBe(96);
  });
});
