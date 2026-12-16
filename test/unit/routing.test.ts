import { expect, it } from 'vitest';
import { feeds } from '@/project/routing';

it('follows sends and keys to see whether one track reaches another', () => {
  const slot = (key?: string) => ({ id: 's', effect: 'x', bypass: false, params: {}, key });
  const tracks = [
    { id: 'voice', sends: [{ id: '1', target: 'bus', levelDb: 0, preFader: false }], inserts: [] },
    { id: 'bus', sends: [], inserts: [] },
    { id: 'music', sends: [], inserts: [slot('bus')] },
  ];
  expect(feeds(tracks, 'voice', 'music')).toBe(true);
  expect(feeds(tracks, 'music', 'voice')).toBe(false);
  expect(feeds(tracks, 'bus', 'voice')).toBe(false);
  // through its folder too
  expect(feeds([{ id: 'drum', folder: 'bus', sends: [], inserts: [] }, ...tracks], 'drum', 'music')).toBe(true);
});
