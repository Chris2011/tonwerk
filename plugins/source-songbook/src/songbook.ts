import type { ServiceMap } from '@/plugin-api';

type Collection = Parameters<ServiceMap['freeSongs']['register']>[0];
type Song = Awaited<ReturnType<Collection['songs']>>[number];
/** One line of `songs.json`; the number is the file's at the University of Virginia. */
type Line = readonly [id: number, title: string, music: string, words: string, languages: string];

/** Well-known songs of The Public Domain Song Anthology: those everybody knows first, then by title. Nothing is fetched. */
export const songbook: Collection = {
  id: 'songbook',
  name: 'The Public Domain Song Anthology',
  address: 'https://doi.org/10.18130/V3/C4RD06',
  terms: 'source-songbook.terms',
  songs: async () => {
    const { songs } = (await import('./songs.json')).default;
    return (songs as unknown as Line[]).map(([id, title, composer, poet, languages]): Song => ({
      id: `songbook-${id}`,
      title,
      composer,
      set: '',
      poet,
      languages: languages.split(' ').filter(Boolean),
      kind: 'song',
      url: `https://dataverse.lib.virginia.edu/api/access/datafile/${id}`,
      fileName: `songbook-${id}.musicxml`,
    }));
  },
};
