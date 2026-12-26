import { describe, expect, it } from 'vitest';
import { AppError } from '@/shared/errors';
import { acceptedExtensions, formatFor, readSong, registerFormat, type SongFormat } from '@/formats/formats';
import { startFormats } from '@/formats/startFormats';
import { getService } from '@/plugin-host/serviceRegistry';
import { createProject, createTrack } from '@/project/schema';

const file = (name: string, type = '') => ({ name, type, data: new ArrayBuffer(4) });
const song = (title: string) => ({ ...createProject(title), tracks: [createTrack('tab', 'Guitar')] });

describe('formats', () => {
  it('finds the reader by extension (any case), else by MIME type; lists what can be opened', () => {
    const gp: SongFormat = { id: 'gp', name: 'Guitar Pro', extensions: ['gp5', 'gp'], read: async () => song('gp') };
    const midi: SongFormat = { id: 'midi', name: 'MIDI', extensions: ['mid'], mimeTypes: ['audio/midi'], read: async () => song('midi') };
    const writeOnly: SongFormat = {
      id: 'pdf',
      name: 'PDF',
      extensions: ['pdf'],
      write: async () => ({ data: new Blob(), extension: 'pdf' }),
    };
    const off = [gp, midi, writeOnly].map(registerFormat);
    expect(formatFor('Song.GP5')?.id).toBe('gp');
    expect(formatFor('download', 'audio/midi')?.id).toBe('midi');
    expect(formatFor('score.pdf')).toBeUndefined(); // it cannot be read
    expect(acceptedExtensions()).toBe('.gp5,.gp,.mid');
    off.forEach((d) => d.dispose());
    expect(formatFor('Song.gp5')).toBeUndefined();
  });

  it('reads a song and checks it like a stored project; unknown and broken files are error values', async () => {
    const offs = [
      registerFormat({ id: 'ok', name: 'ok', extensions: ['ok'], read: async () => song('Waltz') }),
      registerFormat({ id: 'throws', name: 'throws', extensions: ['bad'], read: async () => Promise.reject(new Error('truncated')) }),
      registerFormat({ id: 'says', name: 'says', extensions: ['says'], read: async () => Promise.reject(new AppError('says.why', 'why')) }),
      registerFormat({ id: 'junk', name: 'junk', extensions: ['junk'], read: async () => ({ nonsense: true }) as never }),
    ];
    expect((await readSong(file('a.ok'))).title).toBe('Waltz');
    await expect(readSong(file('a.xyz'))).rejects.toMatchObject({ code: 'format.unknown', params: { name: 'a.xyz' } });
    await expect(readSong(file('a.bad'))).rejects.toMatchObject({ code: 'format.broken', params: { detail: 'truncated' } });
    // a format that says itself what is wrong is not talked over
    await expect(readSong(file('a.says'))).rejects.toMatchObject({ code: 'says.why' });
    await expect(readSong(file('a.junk'))).rejects.toMatchObject({ code: 'format.broken', params: { detail: 'project.invalid' } });
    offs.forEach((d) => d.dispose());
  });

  it("withdraws a plugin's formats when that plugin is switched off", () => {
    startFormats();
    const tracked: { dispose(): void }[] = [];
    const service = getService('formats', { id: 'format-test', name: 'x', version: '1.0.0', apiVersion: 1 }, (d) => {
      tracked.push(d);
      return d;
    });
    service.register({ id: 'test', name: 'Test', extensions: ['tst'], read: async () => service.newProject('t') });
    expect(service.formatFor('a.tst')?.id).toBe('test');
    tracked.forEach((d) => d.dispose());
    expect(service.formatFor('a.tst')).toBeUndefined();
  });
});
