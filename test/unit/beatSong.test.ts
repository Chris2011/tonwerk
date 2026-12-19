import { describe, expect, it } from 'vitest';
import { timelineOf } from '@/plugin-api';
import { arrange, beatIn, beatsOf, change, hasFills, partsOf, type BeatClip, type Part } from '@/plugins/builtin/beat-maker/song';
import { BEATS, notesOf, ROWS, STEP, tapStep, withFill, withLength, type DrumNote } from '@/plugins/builtin/beat-maker/steps';
import { createProject } from '@/project/schema';

const BAR = 16 * STEP;
const rock = notesOf(BEATS[0]);
const one: BeatClip = { id: 'a', startTick: 0, lengthTicks: BAR, notes: rock };
const part = (from: number, to: number): Part => ({ startTick: from * BAR, endTick: to * BAR, bars: [from, to] });
const tap = (notes: readonly DrumNote[], step: number) =>
  tapStep(
    notes,
    ROWS.find((r) => r.id === 'crash')!,
    step,
    'normal',
    0,
  );
const ided = (clips: BeatClip[]) => clips.map((c, i) => ({ ...c, id: c.id ?? `n${i}` }));
/** Two parts, two and four bars, the first with a fill. */
const song = (beat = one) =>
  ided(
    arrange(
      [beat],
      [
        { ...part(0, 2), beat, fill: true },
        { ...part(2, 6), beat, fill: false },
      ],
      'a',
    ),
  );
const bars = (clips: readonly BeatClip[]) => clips.map((c) => [c.startTick / BAR, c.lengthTicks / BAR]);

describe('a beat through the song', () => {
  it('fills its parts bar by bar, with a fill at the end of the first', () => {
    const clips = song();
    expect(bars(clips)).toEqual([0, 1, 2, 3, 4, 5].map((at) => [at, 1]));
    expect(clips[0]).toMatchObject({ id: 'a', notes: rock });
    expect(clips[1]!.notes).toEqual(withFill(rock, BAR));
    expect(hasFills(clips)).toBe(true);
    expect(beatsOf(clips).map((c) => c.id)).toEqual(['a']);
  });

  it('the fill keeps the kick and the first half, and ends with the bar', () => {
    const fill = withFill(notesOf(BEATS[1]), BAR);
    expect(fill.filter((n) => n.pitch === 36)).toHaveLength(3);
    expect(fill.filter((n) => n.pitch === 42 && n.tick >= 8 * STEP)).toEqual([]);
    expect(fill.every((n) => n.tick + n.durationTicks <= BAR)).toBe(true);
  });

  it('a change reaches every clip of the beat and its fills, not one edited by itself', () => {
    const clips = song();
    clips[3] = { ...clips[3]!, notes: [{ tick: 0, durationTicks: STEP, pitch: 49, velocity: 1 }] };
    const next = change(clips, 'a', tap(rock, 0), BAR, []);
    expect(next.map((c) => c.notes.some((n) => n.pitch === 49 && n.velocity === 100))).toEqual([true, true, true, false, true, true]);
    expect(next[1]!.notes).toEqual(withFill(tap(rock, 0), BAR));
    expect(next.map((c) => c.id)).toEqual(clips.map((c) => c.id));
  });

  it('a longer beat is laid out anew in each part, and the one open stays open', () => {
    const long = tap(withLength(rock, 16, 32), 16);
    const next = change(song(), 'a', long, BAR * 2, [0, BAR * 2]);
    expect(bars(next)).toEqual([
      [0, 2],
      [2, 2],
      [4, 2],
    ]);
    expect(next[0]).toMatchObject({ id: 'a', notes: withFill(long, BAR * 2) });
    // and back
    const back = change(ided(next), next[1]!.id ?? 'n1', rock, BAR, [0, BAR * 2]);
    expect(bars(back)).toHaveLength(6);
    expect(hasFills(back)).toBe(true);
  });

  it('a beat that plays once only grows', () => {
    expect(bars(change([one], 'a', withLength(rock, 16, 32), BAR * 2, []))).toEqual([[0, 2]]);
  });

  it('a part takes another beat; long clips of the track stay and the beat rests there', () => {
    const clips = [...song(), { id: 'long', startTick: BAR * 5, lengthTicks: BAR * 3, notes: rock }].filter((c) => c.id !== 'n5');
    const next = arrange(clips, [{ ...part(2, 6), beat: { ...one, name: 'B' }, fill: false }], 'a');
    expect(next.map((c) => c.name ?? c.id)).toEqual(['A', 'A', 'B', 'B', 'B', 'long']);
    expect(beatsOf(next).map((c) => c.name)).toEqual(['A', 'B']);
    expect([part(0, 2), part(2, 6), part(6, 8)].map((p) => beatIn(next, p))).toEqual(['A', 'B', undefined]);
    // the clip that is open goes on to its beat elsewhere
    const without = arrange(next, [{ ...part(0, 2), fill: false }], 'a');
    expect(without.filter((c) => c.id === 'a')).toHaveLength(1);
  });

  it('parts are the sections, and eight bars at a time where there is none', () => {
    const timeline = timelineOf(createProject());
    const verse = { name: 'Verse', startTick: BAR * 4, endTick: BAR * 8 };
    expect(partsOf([verse], BAR * 18, timeline).map((p) => [p.name, p.startTick / BAR, p.endTick / BAR, ...p.bars])).toEqual([
      [undefined, 0, 4, 0, 4],
      ['Verse', 4, 8, 4, 8],
      [undefined, 8, 16, 8, 16],
      [undefined, 16, 18, 16, 18],
    ]);
  });
});
