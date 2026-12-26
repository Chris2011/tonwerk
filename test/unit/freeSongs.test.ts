import { describe, expect, it } from 'vitest';
import { mutopia } from '../../plugins/source-mutopia/src/pieces';
import { songbook } from '../../plugins/source-songbook/src/songbook';
import { songs as lines, writers } from '../../plugins/source-songbook/src/songs.json';
import { findSongs, openScore, openScoreQuartets } from '@/plugins/builtin/source-openscore/songs';

describe('the list of free songs', () => {
  it('has names to read, known songs first, and an address at a fixed state of the corpus', async () => {
    const songs = await openScore.songs();
    expect(songs.length).toBeGreaterThan(1400);
    expect(songs.slice(0, 3).map((s) => `${s.composer}: ${s.title}`)).toEqual([
      'Franz Schubert: Ellens Gesang III, D.839 (Ave Maria)',
      'Johannes Brahms: Wiegenlied',
      'Franz Schubert: Heidenröslein, D.257',
    ]);
    expect(songs[2]).toMatchObject({ set: 'Op.3', poet: 'Johann Wolfgang von Goethe', languages: ['DE'] });
    expect(songs[2]!.url).toMatch(
      /^https:\/\/raw\.githubusercontent\.com\/OpenScore\/Lieder\/[0-9a-f]{40}\/scores\/Schubert%2C_Franz\/Op\.3\/3_Heidenr%C3%B6slein%2C_D\.257\/lc30321236\.mxl$/,
    );
    expect(songs[2]!.fileName).toBe('lc30321236.mxl');
    expect(new Set(songs.map((s) => s.id)).size).toBe(songs.length);
    expect(songs.filter((s) => !s.title || !s.composer || /_/.test(s.title + s.composer))).toEqual([]);
  });

  it('has classical pieces for many instruments, each with who made the score and its licence', async () => {
    const pieces = await mutopia.songs();
    expect(pieces.length).toBeGreaterThan(800);
    expect(pieces[0]).toEqual({
      id: 'mutopia-795',
      title: 'Spanish Romance',
      composer: 'Anonymous',
      set: '',
      poet: '',
      languages: [],
      kind: 'guitar',
      url: expect.stringMatching(/MutopiaProject\/[0-9a-f]{40}\/ftp\/Anonymous\/spanish-romance\/spanish-romance\.ly$/),
      fileName: 'mutopia-795.ly',
      credit: 'jeff covey · CC BY-SA 4.0 · Mutopia 795',
    });
    expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
    expect(
      pieces.filter((p) => !/^.+ · (?:CC0 1\.0|CC BY(?:-SA)? 4\.0) · Mutopia \d+$/.test(p.credit!) || p.credit!.includes('@')),
    ).toEqual([]);
    expect(findSongs(pieces, 'joplin entertainer', { kind: 'piano' })).toHaveLength(1);
    expect(findSongs(pieces, 'joplin', { kind: 'guitar' })).toEqual([]);
    expect(findSongs(pieces, 'toccata fugue bach', { kind: 'organ' })).toHaveLength(1);
    for (const kind of ['choir', 'voice', 'bowed', 'wind', 'ensemble', 'japanese'] as const) {
      expect(pieces.filter((p) => p.kind === kind).length, kind).toBeGreaterThan(20);
    }
  });

  it('has string quartets, the movements of a work told apart', async () => {
    const quartets = await openScoreQuartets.songs();
    expect(quartets.length).toBeGreaterThan(190);
    expect(quartets[1]).toEqual({
      id: 'sq8885439',
      title: 'String Quartet No.12, Op.96 (“American”)',
      composer: 'Antonín Dvořák',
      set: '',
      poet: '',
      languages: [],
      kind: 'strings',
      url: expect.stringMatching(
        /\/OpenScore\/StringQuartets\/[0-9a-f]{40}\/scores\/Dvo%C5%99%C3%A1k%2C_Anton%C3%ADn\/String_Quartet_No\.12.+\/sq8885439\.mxl$/,
      ),
      fileName: 'sq8885439.mxl',
    });
    expect(new Set(quartets.map((q) => `${q.composer}: ${q.title}`)).size).toBe(quartets.length);
    // in the order they are played, not of their numbers
    expect(findSongs(quartets, 'mozart 464').map((q) => q.id)).toEqual(['sq7093885', 'sq7070781', 'sq7078259', 'sq7075297']);
    expect(findSongs(quartets, 'mozart 168')[0]!.title).toBe('String Quartet No.8 in F major, K.168');
    expect(findSongs(quartets, 'indy')[0]!.composer).toBe('Vincent d’Indy');
  });

  it('has well-known songs, free in the European Union too: every writer dead for 70 years', async () => {
    const songs = await songbook.songs();
    expect(songs).toHaveLength(213);
    expect(songs[0]).toEqual({
      id: 'songbook-3926',
      title: 'Silent Night',
      composer: 'Franz Xaver Gruber',
      set: '',
      poet: 'Joseph Mohr, John Freeman Young',
      languages: ['EN'],
      kind: 'song',
      url: 'https://dataverse.lib.virginia.edu/api/access/datafile/3926',
      fileName: 'songbook-3926.musicxml',
    });
    expect(new Set(songs.map((s) => s.id)).size).toBe(songs.length);
    const died: Record<string, number> = { ...writers, Traditional: 0 };
    const named = lines.flatMap(([, , music, words]) => `${music}, ${words}`.split(', ').filter(Boolean));
    expect(named.filter((name) => !(died[name]! <= 1955))).toEqual([]);
    expect(findSongs(songs, 'frere jacques', { kind: 'song', language: 'FR' })).toHaveLength(1);
  });

  it('is searched by every word, whatever the accents, and by language', async () => {
    const songs = await openScore.songs();
    expect(findSongs(songs, 'apres un reve')[0]).toMatchObject({ title: 'Après un rêve', composer: 'Gabriel Fauré' });
    expect(findSongs(songs, 'goethe erlkonig schubert').map((s) => s.id)).toEqual(['lc29062370']);
    expect(findSongs(songs, '')).toHaveLength(songs.length);
    expect(findSongs(songs, 'no such song')).toEqual([]);
    expect(findSongs(songs, '', { kind: 'guitar' })).toEqual([]);
    const french = findSongs(songs, '', { language: 'FR' });
    expect(french.length).toBeGreaterThan(300);
    expect(french.every((s) => s.languages.includes('FR'))).toBe(true);
  });
});
