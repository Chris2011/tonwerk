import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { fromScore } from '@/plugins/builtin/studio/fromScore';
import { createProject, createTrack } from '@/project/schema';

const build = { newProject: createProject, newTrack: createTrack };
const open = async (name: string, data: Uint8Array) => {
  const score = await readScore({ name, data: data.slice().buffer as ArrayBuffer });
  return { score, song: fromScore(scoreToProject(score, build, { importer: 'x' })) };
};
const tex = (text: string) => open('a.atex', new TextEncoder().encode(text));
const notesOf = ({ tracks: [track] }: Awaited<ReturnType<typeof tex>>['song']) =>
  track!.kind === 'instrument' ? track!.clips[0]!.notes : [];

describe('a score as a song of the studio', () => {
  it('a tab becomes notes of the same sound: ties lengthen, dead notes are left out, techniques are articulations', async () => {
    const { song } = await tex(String.raw`\track "Guitar" \instrument 25 \tuning E4 B3 G3 D3 A2 E2
3.6.4 -.6.4 x.6.4 5.1{h}.4 | 7.1.4 3.6{pm}.4 r.2`);
    expect(song.tracks[0]).toMatchObject({ kind: 'instrument', name: 'Guitar', instrument: { gmProgram: 25 } });
    expect(song.tracks[0]).not.toHaveProperty('measures');
    expect(notesOf(song).map((n) => [n.tick, n.durationTicks, n.pitch, n.articulation])).toEqual([
      [0, 1920, 43, undefined],
      [2880, 960, 69, 'legato'],
      [3840, 960, 71, undefined],
      [4800, 960, 43, 'staccato'],
    ]);
  });

  it('triplets keep their time, bars begin where they are written', async () => {
    const { song } = await tex(String.raw`\track "Guitar" \tuning E4 B3 G3 D3 A2 E2
1.1.8{tu 3} 2.1.8{tu 3} 3.1.8{tu 3} 4.1.4 r.2 | 5.1.1`);
    expect(notesOf(song).map((n) => n.tick)).toEqual([0, 320, 640, 960, 3840]);
  });

  it('every note of a Guitar Pro file is where its score has it', async () => {
    const { score, song } = await open('riff.gp5', readFileSync('test/fixtures/guitarpro/riff.gp5'));
    const written = score.tracks[0]!.staves[0]!.bars.flatMap((bar) =>
      bar.voices[0]!.beats.flatMap((beat) =>
        beat.notes.filter((n) => !n.isDead && !n.isTieDestination).map((n) => [beat.absolutePlaybackStart, n.realValue]),
      ),
    );
    const sorted = (list: number[][]) => list.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
    expect(sorted(notesOf(song).map((n) => [n.tick, n.pitch]))).toEqual(sorted(written));
  });

  it('a pick-up bar is as short as its notes, for the tracks and the bar lines', async () => {
    const { song } = await tex(String.raw`\track "Guitar" \tuning E4 B3 G3 D3 A2 E2
\ac 3.1.4 | 5.1.1`);
    expect(song.meterMap).toEqual([
      { bar: 0, numerator: 1, denominator: 4 },
      { bar: 1, numerator: 4, denominator: 4 },
    ]);
    expect(notesOf(song).map((n) => n.tick)).toEqual([0, 960]);
  });

  it('bars too long, from readers without tuplets, are squeezed into their bar; chord sheets are left out', () => {
    const project = createProject('Old');
    const tab = createTrack('tab', 'Guitar') as Extract<ReturnType<typeof createTrack>, { kind: 'tab' }>;
    const beat = { duration: 8, dots: 0, rest: false, notes: [{ string: 0, fret: 0 }] };
    tab.measures = [{ beats: Array.from({ length: 12 }, () => beat) }, { beats: [beat] }];
    project.tracks = [createTrack('chords', 'Words'), tab];
    const song = fromScore(project);
    expect(song.tracks).toHaveLength(1);
    expect(notesOf(song).map((n) => n.tick)).toEqual([...Array.from({ length: 12 }, (_, i) => i * 320), 3840]);
  });
});
