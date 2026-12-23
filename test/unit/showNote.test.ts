import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '@/shared/i18n/i18n';
import { showNote } from '@/theory/showNote';

const all = (texts: string[]) => texts.map(showNote);

describe('showNote', () => {
  afterEach(() => (i18n.global.locale.value = 'en'));

  it('writes ♯ and ♭, and leaves what is no chord', () => {
    expect(all(['F#3', 'B2', 'Bbm', 'F#m7b5', 'G/Bb', 'dim'])).toEqual(['F♯3', 'B2', 'B♭m', 'F♯m7♭5', 'G/B♭', 'dim']);
  });

  it('writes H for B in German – B flat stays B♭, words stay words', () => {
    i18n.global.locale.value = 'de';
    expect(all(['B3', 'Bm7', 'G/B', 'Bb', 'Bb/B', 'A', 'Bridge', '%', ''])).toEqual([
      'H3',
      'Hm7',
      'G/H',
      'B♭',
      'B♭/H',
      'A',
      'Bridge',
      '%',
      '',
    ]);
  });
});
