import { describe, expect, it } from 'vitest';
import drumsDe from '@/plugins/builtin/learn-drums/i18n/de.json';
import drumsEn from '@/plugins/builtin/learn-drums/i18n/en.json';
import drumsPath from '@/plugins/builtin/learn-drums/path.json';
import { laneOf } from '@/plugins/builtin/play-along/engine/targets';
import { grooveProject, songProject } from '@/plugins/builtin/learn-path/songProject';
import type { Groove } from '@/plugins/builtin/learn-path/types';
import { WaitMode } from '@/plugins/builtin/learn-path/waitMode';
import voiceDe from '@/plugins/builtin/learn-voice/i18n/de.json';
import voiceEn from '@/plugins/builtin/learn-voice/i18n/en.json';
import voicePath from '@/plugins/builtin/learn-voice/path.json';
import { createProject, createTrack } from '@/project/schema';
import { PPQ } from '@/project/types';

const build = { newProject: createProject, newTrack: createTrack };
const lookup = (messages: object, key: string) =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
/** Every text key of a path – its own, its units', its exercises' and its groove's. */
const keysOf = (path: typeof drumsPath | typeof voicePath) => [
  path.title,
  path.subtitle,
  ...path.units.flatMap((unit) => [
    unit.title,
    ...(('groove' in unit ? [unit.groove.title] : []) as string[]),
    ...unit.exercises.flatMap((e) =>
      Object.entries(e).flatMap(([field, value]) =>
        ['title', 'text', 'prompt', 'hint', 'question', 'answer'].includes(field)
          ? [value as string]
          : field === 'options'
            ? (value as string[])
            : [],
      ),
    ),
  ]),
];

describe.each([
  ['drums', drumsPath, drumsEn, drumsDe],
  ['voice', voicePath, voiceEn, voiceDe],
] as const)('the %s path', (_name, path, en, de) => {
  it('has every text in English and German', () => {
    for (const key of keysOf(path)) {
      expect(lookup(en, key), key).toBeTypeOf('string');
      expect(lookup(de, key), key).toBeTypeOf('string');
    }
  });
});

describe('the drum path', () => {
  it('ends its unit with a groove: a drum track to play along, on drum lanes', () => {
    const groove = drumsPath.units[0]!.groove as Groove;
    const song = grooveProject(groove, { title: 'Rock', name: 'Drums' }, build);
    expect(song.tempoMap).toEqual([{ tick: 0, bpm: 80 }]);
    const [drums] = song.tracks;
    expect(laneOf(drums!)).toBe('drums');
    const notes = drums?.kind === 'instrument' ? drums.clips[0]!.notes : [];
    // a bar: eight hi-hats, two kicks, two snares – four bars
    expect(notes).toHaveLength(12 * 4);
    expect(notes.filter((n) => n.tick < 4 * PPQ && n.pitch !== 42).map((n) => [n.tick / PPQ, n.pitch])).toEqual([
      [0, 36],
      [1, 38],
      [2, 36],
      [3, 38],
    ]);
  });
});

describe('the voice path', () => {
  it('counts a sung note in any octave – the song in wait mode too', () => {
    const wait = new WaitMode([64, 62, 60], true);
    expect(wait.play(52)).toEqual({ index: 0, correct: true });
    expect(wait.play(51)).toEqual({ index: 1, correct: false });
    expect(wait.play(74)).toBeNull();
    expect(wait.position).toBe(2);
    // without it, the octave counts
    expect(new WaitMode([64]).play(52)).toEqual({ index: 0, correct: false });
  });

  it('its song plays along on a voice track: play-along sings it', () => {
    const song = songProject([64, 62, 60], { title: 'Buns', instrument: 'voice', names: { melody: 'Voice', backing: 'Backing' } }, build);
    expect(laneOf(song.tracks[0]!)).toBe('voice');
  });
});
