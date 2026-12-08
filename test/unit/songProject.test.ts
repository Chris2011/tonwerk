import { describe, expect, it } from 'vitest';
import { keyOf, songProject } from '@/plugins/builtin/learn-path/songProject';
import { createProject, createTrack } from '@/project/schema';
import { PPQ } from '@/project/types';

const build = { newProject: createProject, newTrack: createTrack };
const names = { melody: 'Melody', backing: 'Backing' };
/** Ode to Joy, the first line (public domain), as the piano lesson has it. */
const ODE = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62];

describe("a lesson's song to play along", () => {
  it('the melody a quarter each on the instrument, at the tempo', () => {
    const song = songProject(ODE, { title: 'Ode', names, instrument: 'guitar', bpm: 90 }, build);
    expect(song.title).toBe('Ode');
    expect(song.tempoMap).toEqual([{ tick: 0, bpm: 90 }]);
    const [melody] = song.tracks;
    expect(melody).toMatchObject({ name: 'Melody', instrument: { gmProgram: 24 } });
    const notes = melody?.kind === 'instrument' ? melody.clips[0]!.notes : [];
    expect(notes.map((n) => [n.tick / PPQ, n.pitch])).toEqual(ODE.map((pitch, i) => [i, pitch]));
  });

  it('a backing of I, IV and V – the chord that holds most of each bar, below the melody', () => {
    // in C (the line ends on D): E E F G → I (C E G); G F E D → V (G B D); C C D E → I; E D D → V
    const song = songProject(ODE, { title: 'Ode', names }, build);
    const backing = song.tracks[1];
    expect(backing?.name).toBe('Backing');
    const chords = backing?.kind === 'instrument' ? backing.clips[0]!.notes : [];
    const bars = [0, 1, 2, 3].map((bar) => chords.filter((n) => n.tick === bar * 4 * PPQ).map((n) => n.pitch));
    expect(bars).toEqual([
      [48, 52, 55],
      [43, 47, 50],
      [48, 52, 55],
      [43, 47, 50],
    ]);
    expect(chords.every((n) => n.durationTicks === 4 * PPQ && n.pitch < Math.min(...ODE))).toBe(true);
  });

  it('finds the key in the notes: C for the Ode, G for a line in G', () => {
    expect(keyOf(ODE)).toBe(0);
    expect(keyOf([67, 71, 74, 72, 66, 67])).toBe(7);
  });

  it('IV where the bar asks for it; on a tie the chord of the last note', () => {
    // in C (the B rules out F major): F A F A → IV (F A C, below); G B C → I and V hold two each, C ends it → I
    const song = songProject([65, 69, 65, 69, 67, 71, 72], { title: 'IV', names }, build);
    const chords = song.tracks[1]?.kind === 'instrument' ? song.tracks[1].clips[0]!.notes : [];
    const bar = (n: number) => chords.filter((c) => c.tick === n * 4 * PPQ).map((c) => c.pitch);
    expect([bar(0), bar(1)]).toEqual([
      [41, 45, 48],
      [48, 52, 55],
    ]);
  });
});
