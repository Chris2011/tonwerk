import { describe, expect, it } from 'vitest';
import type { PluginStorage } from '@/plugin-api';
import { cleanTags, createSongLibrary, instrumentsOf, MAX_FILE_BYTES, openersFor, songText } from '@/plugins/builtin/library/songLibrary';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

/** The plugin storage in memory. */
function memoryStorage(): PluginStorage & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async <T>(key: string, fallback: T) => (data.has(key) ? (data.get(key) as T) : fallback),
    set: async (key, value) => void data.set(key, structuredClone(value)),
    delete: async (key) => void data.delete(key),
    keys: async () => [...data.keys()],
  };
}

const song = (title: string): Project => {
  const project = createProject(title);
  project.artist = 'Me';
  const drums = createTrack('instrument', 'Drums');
  if (drums.kind === 'instrument') {
    drums.instrument = { instrumentId: 'gm-drums' };
  }
  project.tracks = [createTrack('tab', 'Guitar'), drums];
  return project;
};
const formats = {
  read: async (file: { name: string }) => {
    if (file.name.endsWith('.bad')) {
      throw new Error('broken');
    }
    return song(file.name.replace(/\..*$/, ''));
  },
  write: async (project: Project, id: string) => ({ data: new Blob([`${id}:${project.title}`], { type: 'text/plain' }), extension: id }),
};
const file = (name: string, size = 8) => ({ name, type: '', data: new ArrayBuffer(size) });

describe('song library', () => {
  it('stores the file and the list apart; the newest song comes first; it survives a reload', async () => {
    const storage = memoryStorage();
    const library = createSongLibrary(storage, formats);
    const first = await library.add(file('Intro.gp'));
    const second = await library.add(file('Outro.mid'));
    expect(await library.add(file('Study.ly'), { title: 'Study No. 3', artist: 'Sor' })).toMatchObject({
      title: 'Study No. 3',
      artist: 'Sor',
    });
    await library.remove(library.songs[0]!.id);
    expect(library.songs.map((s) => s.title)).toEqual(['Outro', 'Intro']);
    expect(first).toMatchObject({ title: 'Intro', artist: 'Me', instruments: ['guitar', 'drums'], fileName: 'Intro.gp', size: 8 });
    expect(await library.file(second.id)).toMatchObject({ name: 'Outro.mid' });

    const again = createSongLibrary(storage, formats);
    await again.load();
    expect(again.songs.map((s) => s.id)).toEqual([second.id, first.id]);
  });

  it('refuses files it cannot read, or that are too large, before storing anything', async () => {
    const storage = memoryStorage();
    const library = createSongLibrary(storage, formats);
    await expect(library.add(file('junk.bad'))).rejects.toThrow('broken');
    await expect(library.add(file('huge.gp', MAX_FILE_BYTES + 1))).rejects.toMatchObject({ code: 'library.tooLarge' });
    expect(storage.data.size).toBe(0);
  });

  it('deletes a song with its file, and remembers when one was opened', async () => {
    const storage = memoryStorage();
    const library = createSongLibrary(storage, formats);
    const a = await library.add(file('A.gp'));
    const b = await library.add(file('B.gp'));
    await library.markOpened(a.id);
    expect(library.songs.find((s) => s.id === a.id)?.openedAt).toBeDefined();
    await library.remove(b.id);
    expect(library.songs.map((s) => s.id)).toEqual([a.id]);
    expect(await library.file(b.id)).toBeUndefined();
    await expect(library.remove(b.id)).rejects.toMatchObject({ code: 'library.missing' });
  });

  it('openers come and go', () => {
    const library = createSongLibrary(memoryStorage(), formats);
    const off = library.registerOpener({ id: 'player', title: 'Play', open: () => {} });
    expect(library.openers.map((o) => o.id)).toEqual(['player']);
    off.dispose();
    off.dispose();
    expect(library.openers).toEqual([]);
  });

  it('keeps the kinds of tracks and offers only the openers that show them', async () => {
    const library = createSongLibrary(memoryStorage(), formats);
    const added = await library.add(file('A.gp'));
    expect(added.kinds).toEqual(['tab', 'instrument']);
    const player = { id: 'player', title: 'Play', kinds: ['tab' as const], open: () => {} };
    const sheets = { id: 'sheets', title: 'Chords', kinds: ['chords' as const], open: () => {} };
    const any = { id: 'any', title: 'Any', open: () => {} };
    expect(openersFor(added, [player, sheets, any]).map((o) => o.id)).toEqual(['player', 'any']);
    // songs added before kinds were kept get every opener
    expect(openersFor({ ...added, kinds: undefined }, [player, sheets]).map((o) => o.id)).toEqual(['player', 'sheets']);
  });

  it('names instrument families from General MIDI programs', () => {
    const project = createProject('Band');
    project.tracks = [0, 33, 73, 25].map((gmProgram) => {
      const track = createTrack('instrument', 'x');
      return track.kind === 'instrument' ? { ...track, instrument: { gmProgram } } : track;
    });
    expect(instrumentsOf(project)).toEqual(['piano', 'bass', 'pipe', 'guitar']);
  });

  it('keeps a star and tags per song, cleaned up', async () => {
    const storage = memoryStorage();
    const library = createSongLibrary(storage, formats);
    const added = await library.add(file('A.gp'));
    await library.update(added.id, { favourite: true, tags: [' Gig ', 'gig', 'slow', ''] });
    expect(library.songs[0]).toMatchObject({ favourite: true, tags: ['Gig', 'slow'] });
    await library.update(added.id, { favourite: false });
    expect(library.songs[0]).toMatchObject({ favourite: false, tags: ['Gig', 'slow'] });
    await expect(library.update('nope', { favourite: true })).rejects.toMatchObject({ code: 'library.missing' });
    expect(cleanTags(Array.from({ length: 20 }, (_, i) => `t${i}`))).toHaveLength(12);
  });

  it('keeps the lyrics of a chord sheet for the search – also for songs added before', async () => {
    const sheet = createProject('Sheet');
    const chords = createTrack('chords', 'Chords');
    if (chords.kind === 'chords') {
      chords.lines = [{ type: 'lyrics', text: 'Light the lantern', chords: [{ at: 0, chord: 'Am' }] }];
    }
    sheet.tracks = [chords];
    expect(songText(sheet)).toBe('Light the lantern Am');

    const storage = memoryStorage();
    const library = createSongLibrary(storage, { ...formats, read: async () => sheet });
    const added = await library.add(file('S.cho'));
    expect(added.text).toBe('Light the lantern Am');
    // an older song without text gets it read once
    library.songs.splice(0, 1, { ...added, text: undefined });
    await library.readMissingTexts();
    expect(library.songs[0]!.text).toBe('Light the lantern Am');
  });

  it('saves a song in another format, named after it – a missing song is an error value', async () => {
    const library = createSongLibrary(memoryStorage(), formats);
    const { id } = await library.add(file('AC/DC: Live?.gp'));
    const saved = await library.saveAs(id, 'mid');
    expect([saved.name, saved.type, await saved.text()]).toEqual(['AC DC Live.mid', 'text/plain', 'mid:AC/DC: Live?']);
    await expect(library.saveAs('nope', 'mid')).rejects.toMatchObject({ code: 'library.missing' });
  });
});
