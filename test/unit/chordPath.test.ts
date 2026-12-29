import { describe, expect, it } from 'vitest';
import { chordPath, SHAPES, SONG } from '@/plugins/builtin/learn-guitar/chordPath';
import de from '@/plugins/builtin/learn-guitar/i18n/de.json';
import en from '@/plugins/builtin/learn-guitar/i18n/en.json';
import { chordProject, GUITAR_STRINGS, notesOf } from '@/plugins/builtin/learn-path/chordSong';
import type { ChordShape } from '@/plugins/builtin/learn-path/types';
import { laneOf, targetsOf } from '@/plugins/builtin/play-along/engine/targets';
import { placeOnStrings } from '@/theory/placeOnStrings';
import { createProject, createTrack } from '@/project/schema';
import { PPQ } from '@/project/types';
import { theory } from '@/theory/startTheory';

const build = { newProject: createProject, newTrack: createTrack };
const lookup = (messages: object, key: string) =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
const exercises = chordPath.units.flatMap((unit) => unit.exercises);

describe('the guitar chord path', () => {
  it('has every text in English and German', () => {
    const keys = [
      chordPath.title,
      ...chordPath.units.map((u) => u.title),
      ...exercises.flatMap((e) => [e.title, e.text, e.prompt, e.hint].filter((key) => key !== undefined)),
    ] as string[];
    for (const key of keys) {
      expect(lookup(en, key), key).toBeTypeOf('string');
      expect(lookup(de, key), key).toBeTypeOf('string');
    }
  });

  it('its shapes are the chords they name, a finger on every pressed string', () => {
    for (const { name, frets, fingers } of Object.values(SHAPES) as ChordShape[]) {
      expect([frets.length, fingers.length], name).toEqual([6, 6]);
      frets.forEach((fret, i) => expect(!!fret, `${name}, string ${i}`).toBe(fingers[i] !== null));
      const used = fingers.filter((f) => f !== null);
      expect(new Set(used).size, name).toBe(used.length);
      const classes = [...new Set(notesOf({ frets }).map((n) => n % 12))].sort((a, b) => a - b);
      const root = theory.parseNote(`${name[0]}4`)! % 12;
      const triad = [0, name.endsWith('m') ? 3 : 4, 7].map((step) => (root + step) % 12).sort((a, b) => a - b);
      expect(classes, name).toEqual(triad);
    }
  });

  it('never asks for the chord that still rings: none twice in a row', () => {
    for (const exercise of exercises.filter((e) => e.type === 'play-chords')) {
      const names = (exercise.chords as ChordShape[]).map((c) => c.name);
      expect(
        names.every((name, i) => name !== names[i - 1]),
        names.join(' '),
      ).toBe(true);
    }
  });

  it('ends with a song to play along: a strum a bar, as the shapes show it, and the melody as long', () => {
    const project = chordProject(SONG, { title: 'Song', names: { chords: 'Chords', melody: 'Melody' } }, theory.parseNote, build);
    const [chords, melody] = project.tracks;
    expect([laneOf(chords!), project.meterMap]).toEqual(['guitar', [{ bar: 0, numerator: 3, denominator: 4 }]]);
    const strums = targetsOf(project, chords!.id);
    expect(strums.map((s) => s.bar)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(strums.every((s) => s.kind === 'chord')).toBe(true);
    // the note highway shows the lesson's grip
    const tuning = GUITAR_STRINGS.map((s) => s.midi);
    for (const { name, frets } of Object.values(SHAPES)) {
      const places = placeOnStrings(notesOf({ frets }), tuning);
      expect(
        places.sort((a, b) => a.string - b.string),
        name,
      ).toEqual(frets.flatMap((fret, string) => (fret === null ? [] : [{ string, fret }])));
    }
    const notes = melody?.kind === 'instrument' ? melody.clips[0]!.notes : [];
    expect(notes.at(-1)!.tick + notes.at(-1)!.durationTicks).toBe(17 * 3 * PPQ);
  });
});
