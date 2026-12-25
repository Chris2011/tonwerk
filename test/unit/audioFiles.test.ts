import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioFiles } from '@/audio/audioFiles';

/** A browser that reads files with "ok" in them, and renders what it is given. */
class FakeContext {
  constructor(
    readonly channels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {}
  destination = {};
  async decodeAudioData(data: ArrayBuffer) {
    if (new TextDecoder().decode(data) !== 'ok') {
      throw new Error('EncodingError');
    }
    return 'by the browser';
  }
  createBuffer = () => ({ copyToChannel: () => {} });
  createBufferSource = () => ({ connect: () => {}, start: () => {} });
  startRendering = async () => ({ channels: this.channels, length: this.length, sampleRate: this.sampleRate });
}

afterEach(() => vi.unstubAllGlobals());

describe('audio files', () => {
  it('asks the browser first, then the reader for the ending, and gives its sound the rate asked for', async () => {
    vi.stubGlobal('OfflineAudioContext', FakeContext);
    const files = createAudioFiles();
    const read = vi.fn(async () => ({ sampleRate: 8000, channels: Array.from({ length: 6 }, () => new Float32Array(800)) }));
    const reader = files.register({ id: 'test', extensions: ['.wma', '.wav'], read });
    expect(
      files
        .accept()
        .split(',')
        .filter((ending) => ending === '.wav'),
    ).toHaveLength(1);
    expect(files.accept()).toContain('.wma');

    expect(await files.decode(new File(['ok'], 'a.wma'), 48_000)).toBe('by the browser');
    expect(read).not.toHaveBeenCalled();
    expect(await files.decode(new File(['?'], 'A.WMA'), 48_000)).toEqual({ channels: 2, length: 4800, sampleRate: 48_000 });
    await expect(files.decode(new File(['?'], 'a.txt'), 48_000)).rejects.toThrow('EncodingError');

    reader.dispose();
    expect(files.accept()).not.toContain('.wma');
    await expect(files.decode(new File(['?'], 'a.wma'), 48_000)).rejects.toThrow('EncodingError');
  });

  it('a file without a single sample is refused', async () => {
    vi.stubGlobal('OfflineAudioContext', FakeContext);
    const files = createAudioFiles();
    files.register({ id: 'test', extensions: ['.wma'], read: async () => ({ sampleRate: 0, channels: [] }) });
    await expect(files.decode(new File(['?'], 'a.wma'), 48_000)).rejects.toThrow('no sound');
  });
});
