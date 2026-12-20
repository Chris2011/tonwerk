import { describe, expect, it } from 'vitest';
import de from '@/plugins/builtin/loops/i18n/de.json';
import en from '@/plugins/builtin/loops/i18n/en.json';
import { BAR, inScale, lengthOf, LOOPS, MOODS, notesBetween, notesOf, PLAYERS, scaleOf } from '@/plugins/builtin/loops/loops';
import { createProject, createTrack } from '@/project/schema';
import { songEnd } from '@/project/songEnd';
import type { AudioTrack, InstrumentTrack } from '@/project/types';

const C_AM = ['C', 'G', 'Am', 'F'];
const notes = (id: string, length = 4 * BAR, chords = C_AM) =>
  notesOf(
    LOOPS.find((l) => l.id === id)!,
    length,
    (tick) => chords[Math.floor(tick / BAR) % chords.length]!,
  );

describe('the loops of the app', () => {
  it('have names, steps for whole bars, and notes that can be played', () => {
    expect(new Set(LOOPS.map((l) => l.id)).size).toBe(LOOPS.length);
    expect(Object.keys(en.loops.names).sort()).toEqual(LOOPS.map((l) => l.id).sort());
    expect(Object.keys(de.loops.names)).toEqual(Object.keys(en.loops.names));
    for (const loop of LOOPS) {
      for (const line of typeof loop.steps === 'string' ? [loop.steps] : Object.values(loop.steps)) {
        expect(line, loop.id).toHaveLength(16);
      }
      const length = lengthOf(loop);
      const played = notesOf(loop, length, (tick) => C_AM[Math.floor(tick / BAR)]!);
      expect(played.length, loop.id).toBeGreaterThan(0);
      for (const n of played) {
        expect(n.tick >= 0 && n.durationTicks > 0 && n.tick + n.durationTicks <= length, loop.id).toBe(true);
        expect(n.velocity >= 1 && n.velocity <= 127, loop.id).toBe(true);
      }
    }
  });

  it('every mood has drums, a bass and something with chords', () => {
    for (const mood of Object.keys(MOODS)) {
      const players = LOOPS.filter((l) => l.mood === mood).map((l) => l.player);
      expect(players).toEqual(expect.arrayContaining(['drums', 'bass', 'keys']));
      expect(players.every((p) => p in PLAYERS)).toBe(true);
    }
  });

  it('play the chords they are given', () => {
    const pcs = (bar: number, played: ReturnType<typeof notes>) =>
      [...new Set(played.filter((n) => Math.floor(n.tick / BAR) === bar).map((n) => n.pitch % 12))].sort((a, b) => a - b);
    expect(pcs(0, notes('held'))).toEqual([0, 4, 7]);
    expect(pcs(2, notes('held'))).toEqual([0, 4, 9]);
    expect(pcs(0, notes('held', BAR, ['Dm7']))).toEqual([0, 2, 5, 9]);
    expect(pcs(0, notes('anchor', BAR, ['E']))).toEqual([4, 11]);
    expect(notes('held', BAR, [''])).toEqual([]);
    // drums do not mind
    expect(notes('floor', BAR, ['']).length).toBeGreaterThan(0);
  });

  it('one of your own goes to another key, whichever way is nearer', () => {
    expect(scaleOf({ tonic: 9, mode: 'minor' })).toBe(0);
    expect(scaleOf({ tonic: 7, mode: 'major' })).toBe(7);
    const c = [{ tick: 0, durationTicks: 1, pitch: 60, velocity: 100 }];
    expect([5, 7, 0].map((to) => inScale(c, 0, to)[0]!.pitch)).toEqual([65, 55, 60]);
  });

  it('are heard note by note, over and over', () => {
    const one = { id: 'floor', instrumentId: '', lengthTicks: BAR, notes: notes('floor', BAR) };
    const twice = notesBetween(one, 0, 2 * BAR);
    expect(twice).toHaveLength(2 * one.notes.length);
    // in pieces: each note once
    const pieces = [0, 1000, 3840, 5000].flatMap((from, i, all) => notesBetween(one, from, all[i + 1] ?? 2 * BAR));
    expect(pieces).toHaveLength(twice.length);
    expect(notesBetween(one, -500, 1).every((n) => n.tick === 0)).toBe(true);
  });
});

describe('the end of a song', () => {
  it('is 16 bars at least with one track, else as far as tracks and sections reach', async () => {
    const info = async (id: string) => {
      if (id === 'gone') {
        throw new Error('gone');
      }
      return { sampleRate: 48_000 };
    };
    const project = createProject();
    expect(await songEnd(project, info)).toBe(16 * BAR);
    const bass = createTrack('instrument', 'Bass') as InstrumentTrack;
    bass.clips.push({ id: 'n', startTick: 0, lengthTicks: 2 * BAR, notes: [] });
    project.tracks.push(bass);
    expect(await songEnd(project, info)).toBe(16 * BAR);
    const voice = createTrack('audio', 'Voice') as AudioTrack;
    // 5.1 seconds at 120 BPM: two bars and a half
    voice.clips.push({
      id: 'a',
      sourceId: 'gone',
      startTick: 0,
      offsetSamples: 0,
      lengthSamples: 244_800,
      gainDb: 0,
      fadeInSamples: 0,
      fadeOutSamples: 0,
    });
    project.tracks.push(voice);
    expect(await songEnd(project, info)).toBe(3 * BAR);
    project.sections.push({ id: 's', name: 'Verse', startTick: 0, endTick: 8 * BAR });
    expect(await songEnd(project, info)).toBe(8 * BAR);
  });
});
