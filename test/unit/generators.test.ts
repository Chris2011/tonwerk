import { describe, expect, it } from 'vitest';
import guitar from '@/plugins/builtin/learn-guitar/curriculum.json';
import type { Curriculum, Skill } from '@/plugins/builtin/learn-path/curriculum';
import { GENERATORS } from '@/plugins/builtin/learn-path/generators';
import { generateUnit } from '@/plugins/builtin/learn-path/generateUnit';
import texts from '@/plugins/builtin/learn-path/i18n/en.json';
import { seeded } from '@/plugins/builtin/learn-path/random';
import piano from '@/plugins/builtin/learn-piano/curriculum.json';
import { theory } from '@/theory/startTheory';

/**
 * Generated exercises over many seeds, for every level of both curricula: notes in range, exactly one right
 * answer, rhythms that fill the bar, scales that end on their tonic – and the same seed gives the same unit.
 */
const CURRICULA = [piano, guitar] as Curriculum[];
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 1);
const midi = (name: unknown) => theory.parseNote(name as string)!;
const hasText = (key: string) =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], texts) !== undefined;
const LENGTHS: Record<string, number> = {
  whole: 4,
  'dotted-half': 3,
  half: 2,
  'dotted-quarter': 1.5,
  quarter: 1,
  'dotted-eighth': 0.75,
  eighth: 0.5,
  sixteenth: 0.25,
};

/** Every (curriculum, skill, level) that has a generator. */
const CASES = CURRICULA.flatMap((curriculum) =>
  curriculum.skills
    .filter((skill) => GENERATORS[skill.kind])
    .flatMap((skill) =>
      skill.levels.map((_, level) => [`${curriculum.instrument} ${skill.id} ${level + 1}`, curriculum, skill, level] as const),
    ),
);

describe('random', () => {
  it('the same seed gives the same numbers, another seed others', () => {
    const draw = (seed: number) => Array.from({ length: 5 }, seeded(seed).next);
    expect(draw(42)).toEqual(draw(42));
    expect(draw(42)).not.toEqual(draw(43));
    const random = seeded(7);
    expect(Array.from({ length: 200 }, () => random.int(1, 3)).every((n) => n >= 1 && n <= 3)).toBe(true);
  });
});

describe('generated units', () => {
  it('the same request gives the same unit; another seed another unit', () => {
    const request = { curriculum: piano as Curriculum, skill: 'read-treble', level: 0, seed: 1234 };
    const unit = generateUnit(request, theory)!;
    expect(unit.exercises).toHaveLength(8);
    expect(generateUnit(request, theory)).toEqual(unit);
    expect(generateUnit({ ...request, seed: 99 }, theory)!.exercises).not.toEqual(unit.exercises);
    expect(unit.id).toBe('gen-read-treble-0-1234');
  });

  it('an unknown skill or level gives no unit', () => {
    expect(generateUnit({ curriculum: piano as Curriculum, skill: 'nope', level: 0, seed: 1 }, theory)).toBeUndefined();
    expect(generateUnit({ curriculum: piano as Curriculum, skill: 'read-treble', level: 99, seed: 1 }, theory)).toBeUndefined();
  });

  it.each(CASES)('%s: right over many seeds', (_name, curriculum, skill, level) => {
    for (const seed of SEEDS) {
      const unit = generateUnit({ curriculum, skill: skill.id, level, seed }, theory)!;
      unit.exercises.forEach((exercise) => check(skill, skill.levels[level] as unknown as Record<string, unknown>, exercise));
    }
  });
});

function check(skill: Skill, level: Record<string, unknown>, exercise: Record<string, unknown>) {
  switch (skill.kind) {
    case 'read-notes':
    case 'play-notes': {
      const note = midi(exercise.note);
      expect(note).toBeGreaterThanOrEqual(midi(level.from));
      expect(note).toBeLessThanOrEqual(midi(level.to));
      if (!level.accidentals && !level.keys) {
        expect([1, 3, 6, 8, 10]).not.toContain(note % 12); // naturals only
      }
      if (level.strings) {
        const [low, high] = level.frets as [number, number];
        expect((level.strings as number[]).some((open) => note - open >= low && note - open <= high)).toBe(true);
      }
      break;
    }
    case 'hear-direction': {
      const [[a], [b]] = exercise.play as string[][];
      const distance = Math.abs(midi(b) - midi(a));
      expect(distance).toBeGreaterThanOrEqual(level.smallest as number);
      expect(distance).toBeLessThanOrEqual(level.biggest as number);
      expect(exercise.answer).toBe(midi(b) > midi(a) ? 'learn-path.generated.second' : 'learn-path.generated.first');
      break;
    }
    case 'hear-intervals':
    case 'hear-chords':
    case 'hear-progressions': {
      const options = exercise.options as string[];
      expect(new Set(options).size).toBe(options.length);
      expect(options.filter((o) => o === exercise.answer)).toHaveLength(1); // exactly one right answer
      expect(options.length).toBeGreaterThanOrEqual(2);
      expect(options.length).toBeLessThanOrEqual(4);
      if (skill.kind !== 'hear-progressions') {
        options.forEach((o) => expect(hasText(o), o).toBe(true));
      }
      if (skill.kind === 'hear-intervals') {
        const notes = (exercise.play as string[][]).flat().map(midi);
        expect(`learn-path.intervals.${notes[1]! - notes[0]!}`).toBe(exercise.answer);
      }
      break;
    }
    case 'rhythm': {
      const beats = exercise.beats as number[];
      expect(beats[0]).toBe(0);
      const lengths = beats.map((b, i) => (beats[i + 1] ?? 4) - b);
      const allowed = (level.values as string[]).map((v) => LENGTHS[v]);
      lengths.forEach((l) => expect(allowed).toContain(l));
      if (!level.syncopation) {
        beats.forEach((b, i) => lengths[i]! >= 1 && expect(Number.isInteger(b)).toBe(true));
      }
      break;
    }
    case 'sight-reading': {
      const notes = (exercise.notes as string[]).map(midi);
      expect(notes).toHaveLength((level.bars as number) * 4);
      notes.forEach((n) => expect(n >= midi(level.from) && n <= midi(level.to)).toBe(true));
      break;
    }
    case 'scales': {
      const notes = (exercise.notes as string[]).map(midi);
      expect(notes[0]).toBe(notes.at(-1)); // up and back down to the tonic
      expect(Math.max(...notes) - notes[0]!).toBe(12 * (level.octaves as number));
      break;
    }
  }
}
