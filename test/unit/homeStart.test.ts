import { describe, expect, it } from 'vitest';
import { pickStart, type HomeStartOffer } from '@/home/homeStarts';
import { lastPlayed, type Song, type SongOpener } from '@/plugins/builtin/library/songLibrary';
import { nextUnit, type PagePath } from '@/plugins/builtin/learn-path/pagePaths';

const offer = (title: string, since?: string): HomeStartOffer => ({ icon: '', title, action: '', since, open: () => {} });

describe('the card on top of the home page', () => {
  it('goes on with what was done last, else starts with the first offer there is', () => {
    expect(pickStart([undefined, offer('first'), offer('second')])?.title).toBe('first');
    expect(pickStart([offer('first'), offer('old', '2026-12-01T10:00:00Z'), offer('new', '2026-12-02T10:00:00Z')])?.title).toBe('new');
    expect(pickStart([undefined])).toBeUndefined();
  });

  it('offers the song opened last, but only with a player for it', () => {
    const song = (id: string, openedAt?: string) => ({ id, openedAt, kinds: ['tab'] }) as Song;
    const player = { id: 'tab-player', kinds: ['tab'] } as SongOpener;
    const songs = [song('never'), song('old', '2026-12-01T10:00:00Z'), song('new', '2026-12-02T10:00:00Z')];
    expect(lastPlayed(songs, [player])?.song.id).toBe('new');
    expect(lastPlayed(songs, [])).toBeUndefined();
    expect(lastPlayed([song('never')], [player])).toBeUndefined();
  });
});

describe('the unit to play next', () => {
  const path = (id: string, ...units: string[]): PagePath => ({
    id,
    title: id,
    icon: '',
    units: units.map((u) => ({ id: u, title: u, to: u })),
  });
  const paths = [path('piano.a', '1'), path('guitar.a', '1', '2'), path('guitar.b', '1')];
  const next = (done: string[], last?: string) => {
    const found = nextUnit(paths, {
      isDone: (p, u) => done.includes(`${p}/${u}`),
      last: () => (last ? { path: last, at: 'then' } : undefined),
    });
    return found && `${found.path.id}/${found.unit.id} ${found.since}`;
  };

  it('begins with the first, stays on the path, then on the instrument, then takes any – until all is done', () => {
    expect(next([])).toBe('piano.a/1 undefined');
    expect(next(['guitar.a/1'], 'guitar.a')).toBe('guitar.a/2 then');
    expect(next(['guitar.a/1', 'guitar.a/2'], 'guitar.a')).toBe('guitar.b/1 then');
    expect(next(['guitar.a/1', 'guitar.a/2', 'guitar.b/1'], 'guitar.b')).toBe('piano.a/1 then');
    expect(next(['piano.a/1', 'guitar.a/1', 'guitar.a/2', 'guitar.b/1'], 'piano.a')).toBeUndefined();
    expect(next([], 'switched-off.path')).toBe('piano.a/1 then');
  });
});
