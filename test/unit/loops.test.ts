import { describe, expect, it } from 'vitest';
import de from '@/plugins/builtin/loops/i18n/de.json';
import en from '@/plugins/builtin/loops/i18n/en.json';
import { inScale, lay, LOOPS, MOODS, notesBetween, PLAYERS, scaleOf, type LoopClip } from '@/plugins/builtin/loops/loops';
import { createProject, createTrack } from '@/project/schema';
import { songEnd } from '@/project/songEnd';
import type { AudioTrack, InstrumentTrack } from '@/project/types';

const BAR = 3840;
const loop = (id: string) => ({ ...LOOPS.find((l) => l.id === id)!, name: en.loops.names[id as 'bounce'] });
const names = new Set(Object.values(en.loops.names));
const isLoop = (c: LoopClip) => !!c.name && names.has(c.name);
const spans = (clips: readonly LoopClip[]) => clips.map((c) => [c.name, c.startTick / BAR, c.lengthTicks / BAR]);

describe('the loops of the app', () => {
  it('have names and whole bars of notes that can be played', () => {
    expect(new Set(LOOPS.map((l) => l.id)).size).toBe(LOOPS.length);
    expect(Object.keys(en.loops.names).sort()).toEqual(LOOPS.map((l) => l.id).sort());
    expect(Object.keys(de.loops.names)).toEqual(Object.keys(en.loops.names));
    for (const { id, notes, lengthTicks } of LOOPS) {
      expect(notes.length, id).toBeGreaterThan(0);
      expect(lengthTicks % BAR, id).toBe(0);
      for (const n of notes) {
        expect(n.tick >= 0 && n.durationTicks > 0 && n.tick + n.durationTicks <= lengthTicks, id).toBe(true);
        expect(n.velocity >= 1 && n.velocity <= 127, id).toBe(true);
      }
    }
  });

  it('stay in the scale of C major, in other keys in theirs, and near where they were', () => {
    const scale = new Set([0, 2, 4, 5, 7, 9, 11]);
    for (const l of LOOPS.filter((one) => !one.drums)) {
      expect(
        l.notes.every((n) => scale.has(n.pitch % 12)),
        l.id,
      ).toBe(true);
      for (let to = 0; to < 12; to++) {
        const moved = inScale(l, 0, to);
        expect(moved.notes.every((n) => scale.has((((n.pitch - to) % 12) + 12) % 12))).toBe(true);
        expect(Math.abs(moved.notes[0]!.pitch - l.notes[0]!.pitch)).toBeLessThanOrEqual(6);
      }
    }
    expect(scaleOf({ tonic: 9, mode: 'minor' })).toBe(0);
    expect(scaleOf({ tonic: 7, mode: 'major' })).toBe(7);
    expect(inScale(loop('floor'), 0, 5).notes).toEqual(loop('floor').notes);
  });

  it('every mood has drums, a bass and something with chords', () => {
    for (const mood of Object.keys(MOODS)) {
      const players = LOOPS.filter((l) => l.mood === mood).map((l) => l.player);
      expect(players).toEqual(expect.arrayContaining(['drums', 'bass', 'keys']));
      expect(players.every((p) => p in PLAYERS)).toBe(true);
    }
  });
});

describe('loops in a song', () => {
  it('repeat through a stretch, the last one cut', () => {
    const clips = lay([], loop('bounce'), 0, 6 * BAR, isLoop)!;
    expect(spans(clips)).toEqual([
      ['Bouncing bass', 0, 4],
      ['Bouncing bass', 4, 2],
    ]);
    expect(clips[1]!.notes.every((n) => n.tick + n.durationTicks <= 2 * BAR)).toBe(true);
  });

  it('take the place of other loops there, also in the middle of one; what was played stays', () => {
    const first = lay([], loop('bounce'), 0, 8 * BAR, isLoop)!.map((c, i) => ({ ...c, id: `c${i}` }));
    const second = lay(first, loop('stroll'), 2 * BAR, 6 * BAR, isLoop)!;
    expect(spans(second)).toEqual([
      ['Bouncing bass', 0, 2],
      ['Strolling bass', 2, 4],
      ['Bouncing bass', 6, 2],
    ]);
    // the third bar of the loop is now the first of its rest: A minor
    expect(second[2]!.notes[0]).toMatchObject({ tick: 0, pitch: first[0]!.notes.find((n) => n.tick === 2 * BAR)!.pitch });
    expect(second.map((c) => c.id)).toEqual(['c0', undefined, undefined]);

    const played: LoopClip = { id: 'p', startTick: 0, lengthTicks: BAR, notes: [] };
    expect(lay([played], loop('bounce'), 0, 4 * BAR, isLoop)).toBeUndefined();
    expect(lay([played], loop('bounce'), BAR, 2 * BAR, isLoop)).toHaveLength(2);
  });

  it('are heard note by note, over and over', () => {
    const one = loop('floor');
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
