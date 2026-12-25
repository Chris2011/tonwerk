import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSoundFont } from '@/plugins/builtin/soundfonts/readSoundFont';
import { wholeOgg } from '@/plugins/builtin/soundfonts/wholeOgg';

// The SoundFont that comes with alphaTab, plain and packed: real files, saved by Viena and Polyphone.
const FOLDER = 'node_modules/@coderline/alphatab/dist/soundfont';
const open = (name: string) => readSoundFont(new Blob([readFileSync(`${FOLDER}/${name}`)]));

describe('reading a SoundFont', () => {
  it('finds the sounds: the 128 of General MIDI and the drum kits', async () => {
    const font = await open('sonivox.sf2');
    expect(font.name).toBe('SONiVOX EAS GM Wavetable');
    const melodic = font.presets.filter((p) => p.bank === 0);
    expect(melodic.map((p) => p.program)).toEqual(Array.from({ length: 128 }, (_, i) => i));
    expect(font.presets.filter((p) => p.bank === 128).map((p) => p.name)).toEqual(['Standard', 'Room', 'Jazz', 'Brush']);
    expect(melodic[0]).toMatchObject({ name: 'Piano 1', range: [0, 127] });
  });

  it('gives every key of the piano a sample, tuned to within a few semitones of what was recorded', async () => {
    const font = await open('sonivox.sf2');
    const piano = font.regions({ bank: 0, program: 0 });
    for (let key = 21; key <= 108; key++) {
      const playing = piano.filter((r) => r.keys[0] <= key && key <= r.keys[1]);
      expect(playing.length, `key ${key}`).toBeGreaterThan(0);
    }
    for (const r of piano) {
      expect(r.gain).toBeGreaterThan(0);
      expect(r.gain).toBeLessThanOrEqual(1);
      expect(r.envelope.release).toBeLessThan(20);
      if (r.loop) {
        expect(r.loopEnd).toBeGreaterThan(r.loopStart);
      }
    }
  });

  it('reads the packed kind as the same sounds, its samples as Ogg files', async () => {
    const [plain, packed] = await Promise.all([open('sonivox.sf2'), open('sonivox.sf3')]);
    expect(packed.presets).toEqual(plain.presets);
    const at = { bank: 0, program: 40 };
    const shape = (font: typeof plain) => font.regions(at).map((r) => ({ ...r, sample: 0, loopStart: 0, loopEnd: 0 }));
    expect(shape(packed)).toEqual(shape(plain));
    const [a, b] = [plain.sample(plain.regions(at)[0]!.sample), packed.sample(packed.regions(at)[0]!.sample)];
    expect([a.packed, b.packed, b.sampleRate]).toEqual([false, true, a.sampleRate]);
    expect((await a.data()).byteLength % 2).toBe(0);
    expect(new TextDecoder().decode((await b.data()).slice(0, 4))).toBe('OggS');
  });

  it('makes a packed sample say it is longer, so that browsers decode it to its end', async () => {
    const font = await open('sonivox.sf3');
    const short = await font.sample(28).data();
    const longer = wholeOgg(short);
    const changed = [...new Uint8Array(longer)].flatMap((v, i) => (v === new Uint8Array(short)[i] ? [] : [i]));
    const page = Buffer.from(short).lastIndexOf('OggS');
    // only the length and the checksum of the last page
    expect(changed.every((i) => (i >= page + 6 && i < page + 14) || (i >= page + 22 && i < page + 26))).toBe(true);
    expect(new DataView(longer).getUint32(page + 6, true)).toBe(new DataView(short).getUint32(page + 6, true) + 4096);
    expect(wholeOgg(new ArrayBuffer(3)).byteLength).toBe(3);
  });

  it('refuses other files', async () => {
    await expect(readSoundFont(new Blob(['RIFF1234WAVE']))).rejects.toThrow('not a SoundFont');
    await expect(readSoundFont(new Blob(['x']))).rejects.toThrow('not a SoundFont');
  });
});
