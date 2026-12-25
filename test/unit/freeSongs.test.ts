import { describe, expect, it } from 'vitest';
import { findSongs, openScore } from '@/plugins/builtin/source-openscore/songs';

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
