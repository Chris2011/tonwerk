import { describe, expect, it } from 'vitest';
import { readChordPro } from '../../plugins/format-chordpro/src/chordPro';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import de from '@/plugins/builtin/library/i18n/de.json';
import en from '@/plugins/builtin/library/i18n/en.json';
import { STARTERS, starterFile, startersFor } from '@/plugins/builtin/library/starterSongs';
import { createProject, createTrack } from '@/project/schema';
import { PPQ, type Project } from '@/project/types';
import { parseChord } from '@/theory/chordSymbols';

const build = { newProject: createProject, newTrack: createTrack };
const starter = (id: string) => STARTERS.find((s) => s.id === id)!;
const read = async (id: string) => {
  const file = starterFile(starter(id), 'My title');
  return scoreToProject(await readScore({ name: file.name, data: await file.arrayBuffer() }), build, { importer: 'test' });
};
type Beat = Extract<Project['tracks'][number], { kind: 'tab' }>['measures'][number]['beats'][number];
const quarters = (beat: Beat) => (4 / beat.duration) * (beat.dots ? 1.5 : 1);

describe('the starter songs', () => {
  it('have a title and a line of text in English and German', () => {
    for (const { id } of STARTERS) {
      for (const texts of [en, de]) {
        expect(texts.library.starters).toHaveProperty([id, 'title'], expect.any(String));
        expect(texts.library.starters).toHaveProperty([id, 'text'], expect.any(String));
      }
    }
  });

  it('Ode to Joy: two hands, sixteen bars each, under the title in the language of the user', async () => {
    const song = await read('odeToJoy');
    expect(song).toMatchObject({ title: 'My title', artist: 'Ludwig van Beethoven', tempoMap: [{ tick: 0, bpm: 90 }] });
    expect(song.tracks.map((t) => t.kind)).toEqual(['instrument', 'instrument']);
    for (const track of song.tracks) {
      const notes = track.kind === 'instrument' ? track.clips[0]!.notes : [];
      expect(Math.max(...notes.map((n) => n.tick + n.durationTicks))).toBe(16 * 4 * PPQ);
    }
    const right = song.tracks[0]!.kind === 'instrument' ? song.tracks[0].clips[0]!.notes : [];
    expect(right.slice(0, 8).map((n) => n.pitch)).toEqual([64, 64, 65, 67, 67, 65, 64, 62]);
  });

  it.each([
    ['amazingGrace', 17, 3, 2],
    ['firstRiff', 8, 4, 3],
  ])('%s: %i full bars of %i beats on every string track', async (id, bars, beats, tracks) => {
    const song = await read(id);
    expect(song.meterMap[0]).toMatchObject({ numerator: beats, denominator: 4 });
    expect(song.tracks).toHaveLength(tracks);
    for (const track of song.tracks) {
      if (track.kind === 'tab') {
        expect(track.measures).toHaveLength(bars);
        expect(track.measures.map((m) => m.beats.reduce((sum, beat) => sum + quarters(beat), 0))).toEqual(Array(bars).fill(beats));
      }
    }
  });

  it('First Riff: drums as General MIDI drums, to the end', async () => {
    const drums = (await read('firstRiff')).tracks[2]!;
    const notes = drums.kind === 'instrument' ? drums.clips[0]!.notes : [];
    expect(drums).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    expect([...new Set(notes.map((n) => n.pitch))].sort()).toEqual([36, 38, 42, 49]);
  });

  it('Auld Lang Syne: a chord sheet with its words', async () => {
    const text = await starterFile(starter('auldLangSyne'), 'My title').text();
    const song = readChordPro(text, build, { parseChord }, { importer: 'test' });
    expect(song).toMatchObject({ title: 'My title', tracks: [{ kind: 'chords' }] });
    expect(JSON.stringify(song.tracks[0])).toContain('acquaintance');
  });
});

describe('which starters are offered', () => {
  const ids = (names: string[], canRead: (name: string) => boolean = () => true) =>
    startersFor(
      names.map((fileName) => ({ fileName })),
      canRead,
    ).map((s) => s.id);

  it('all in an empty library, then the ones not added yet; none beside songs of your own', () => {
    expect(ids([])).toEqual(['odeToJoy', 'amazingGrace', 'firstRiff', 'auldLangSyne']);
    expect(ids(['tonwerk-ode-to-joy.atex'])).toEqual(['amazingGrace', 'firstRiff', 'auldLangSyne']);
    expect(ids(['tonwerk-ode-to-joy.atex', 'mine.gp'])).toEqual([]);
  });

  it('only those a plugin can read: no chord sheet without the chord sheet plugin', () => {
    expect(ids([], (name) => name.endsWith('.atex'))).toEqual(['odeToJoy', 'amazingGrace', 'firstRiff']);
  });
});
