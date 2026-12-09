import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { createI18n } from 'vue-i18n';
import guitar from '@/plugins/builtin/learn-guitar/curriculum.json';
import guitarDe from '@/plugins/builtin/learn-guitar/i18n/de.json';
import guitarEn from '@/plugins/builtin/learn-guitar/i18n/en.json';
import type { Curriculum } from '@/plugins/builtin/learn-path/curriculum';
import type { Learner } from '@/plugins/builtin/learn-path/learner';
import { registry } from '@/plugins/builtin/learn-path/learnPathService';
import { checkUnit, practiceUnit, skillPathsOf } from '@/plugins/builtin/learn-path/skillPaths';
import UnitPlayer from '@/plugins/builtin/learn-path/UnitPlayer.vue';
import piano from '@/plugins/builtin/learn-piano/curriculum.json';
import pianoDe from '@/plugins/builtin/learn-piano/i18n/de.json';
import pianoEn from '@/plugins/builtin/learn-piano/i18n/en.json';
import { theory } from '@/theory/startTheory';

const lookup = (messages: object, key: string) =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

describe.each([
  ['guitar', guitar as Curriculum, guitarEn, guitarDe],
  ['piano', piano as Curriculum, pianoEn, pianoDe],
])('skill paths: %s', (_name, curriculum, en, de) => {
  const paths = skillPathsOf(curriculum);

  it('several side by side, their texts in both languages, every step a level there is – once per path', () => {
    expect(paths.length).toBeGreaterThanOrEqual(4);
    for (const [i, path] of paths.entries()) {
      expect(lookup(en, path.title), path.title).toBeTypeOf('string');
      expect(lookup(de, path.title), path.title).toBeTypeOf('string');
      expect(path.units, path.id).toHaveLength(curriculum.paths![i]!.steps.length);
      expect(new Set(path.units.map((u) => u.id)).size).toBe(path.units.length);
    }
  });

  it('every level makes a check – only its exercises – and a practice, with its song at the end', () => {
    for (const path of paths) {
      for (const step of path.units) {
        for (const seed of SEEDS) {
          const check = checkUnit(path, step, seed, theory)!;
          const practice = practiceUnit(path, step, seed, [], theory)!;
          const melodies = check.exercises[0]!.type === 'song';
          expect(check.exercises, step.id).toHaveLength(melodies ? 3 : 10);
          expect(practice.exercises, step.id).toHaveLength((melodies ? 3 : 8) + (step.song ? 1 : 0));
          if (step.song) {
            const song = practice.exercises.at(-1)!;
            expect(song).toMatchObject({ type: 'song', title: 'learn-path.skills.song' });
            const notes = (song.notes as string[]).map((n) => theory.parseNote(n)!);
            expect(notes).toHaveLength(step.song.bars * 4);
            expect(Math.min(...notes)).toBeGreaterThanOrEqual(theory.parseNote(step.song.from)!);
            expect(Math.max(...notes)).toBeLessThanOrEqual(theory.parseNote(step.song.to)!);
          }
        }
      }
    }
  });
});

it("the left hand's songs are written in the bass clef", () => {
  const left = skillPathsOf(piano as Curriculum).find((p) => p.id.endsWith('.left'))!;
  const step = left.units.find((u) => u.song)!;
  expect(practiceUnit(left, step, 1, [], theory)!.exercises.at(-1)).toMatchObject({ clef: 'bass' });
});

describe('the score of a unit', () => {
  /** A unit of one exercise of this type, answered like this (right or wrong, in order). */
  function scoreOf(type: string, answers: boolean[]): unknown {
    const component = defineComponent({
      props: { exercise: { type: Object, required: true } },
      emits: ['answer', 'done'],
      setup:
        (_props, { emit }) =>
        () =>
          h('button', { onClick: () => (answers.forEach((correct) => emit('answer', { item: 'C4', correct })), emit('done')) }),
    });
    registry.types.splice(0, registry.types.length, { id: type, component });
    const learner = { answer: () => {}, practise: () => {} } as unknown as Learner;
    const player = mount(UnitPlayer, {
      props: { unit: { id: 'u', title: 'u', exercises: [{ type }] }, learner },
      global: { plugins: [createI18n({ legacy: false, locale: 'en', missingWarn: false, fallbackWarn: false })] },
    });
    void player.find('button').trigger('click');
    return player.emitted('finished')?.[0]?.[0];
  }

  it('counts the first try at an exercise – and every note of a song', () => {
    expect(scoreOf('choice', [false, true])).toBe(0);
    expect(scoreOf('choice', [true])).toBe(1);
    expect(scoreOf('song', [true, false, true, true])).toBe(0.75);
  });
});
