import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { encodeLossy } from '@/plugins/builtin/export-audio/lossy';
import { OPUS_RATE, oggOpus, PRE_SKIP } from '@/plugins/builtin/export-audio/oggOpus';
import { oggChecksum } from '@/shared/oggChecksum';

const RATE = 44_100;
const tone = Float32Array.from({ length: RATE * 2 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / RATE));
const wasm = (name: string) => new Uint8Array(readFileSync(`node_modules/wasm-media-encoders/wasm/${name}.wasm`));
const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

/** The pages of an Ogg file, each checked. */
function pagesOf(file: Uint8Array) {
  const pages = [];
  for (let at = 0; at < file.length;) {
    const view = new DataView(file.buffer, file.byteOffset + at);
    expect(new TextDecoder().decode(file.subarray(at, at + 4))).toBe('OggS');
    const lacing = [...file.subarray(at + 27, at + 27 + view.getUint8(26))];
    const size = 27 + lacing.length + lacing.reduce((a, b) => a + b, 0);
    const page = file.slice(at, at + size);
    page.fill(0, 22, 26);
    expect(oggChecksum(page)).toBe(view.getUint32(22, true));
    pages.push({ flags: view.getUint8(5), granule: Number(view.getBigUint64(6, true)), lacing, data: page.slice(27 + lacing.length) });
    at += size;
  }
  return pages;
}

describe('small sound files', () => {
  it('MP3: frames of the bitrate asked for, as long as the sound', async () => {
    const { data, clipped } = await encodeLossy([tone, tone], RATE, 'mp3', 'good', wasm('mp3'));
    const file = await bytes(data);
    expect(data.type).toBe('audio/mpeg');
    expect(clipped).toBe(0);
    // MPEG 1, layer 3; 192 kbit/s (11) at 44.1 kHz (0)
    expect([file[0], file[1]! & 0xfe, file[2]! & 0xfc]).toEqual([0xff, 0xfa, 0xb0]);
    expect(file.length / (192_000 / 8)).toBeCloseTo(2, 0);
  });

  it('OGG: whole pages, the last one as late as the sound is long; what is too loud is counted', async () => {
    const loud = tone.map((v) => v * 2.2);
    const { data, clipped } = await encodeLossy([loud, tone], RATE, 'ogg', 'small', wasm('ogg'));
    const pages = pagesOf(await bytes(data));
    expect(new TextDecoder().decode(pages[0]!.data.subarray(1, 7))).toBe('vorbis');
    expect(pages.at(-1)).toMatchObject({ granule: tone.length });
    expect(clipped).toBeGreaterThan(100);
  });

  it('Opus packets in Ogg: header, tags, pages of a second, the time of the end where the sound ends', () => {
    const frames = OPUS_RATE * 2;
    const packets = Array.from({ length: 103 }, (_, i) => ({ data: new Uint8Array(i ? 300 : 255).fill(i), frames: 960 }));
    const pages = pagesOf(Uint8Array.from(oggOpus(packets, { channels: 2, frames }).flatMap((p) => [...p])));
    expect(pages.map((p) => p.flags)).toEqual([2, 0, 0, 0, 4]);
    expect(new TextDecoder().decode(pages[0]!.data.subarray(0, 8))).toBe('OpusHead');
    expect(new TextDecoder().decode(pages[1]!.data.subarray(0, 8))).toBe('OpusTags');
    expect(pages[2]!.lacing.slice(0, 4)).toEqual([255, 0, 255, 45]); // 255 bytes need an empty piece to end
    expect(pages.slice(2).map((p) => p.granule)).toEqual([48_000, 96_000, frames + PRE_SKIP]);
  });
});
