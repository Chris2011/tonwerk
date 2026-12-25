import { createEncoder } from 'wasm-media-encoders';
import mp3Wasm from 'wasm-media-encoders/wasm/mp3?url';
import oggWasm from 'wasm-media-encoders/wasm/ogg?url';
import { AppError } from '@/plugin-api';
import { OPUS_RATE, oggOpus, PRE_SKIP } from './oggOpus';

export const QUALITIES = ['small', 'good', 'best'] as const;
export type Quality = (typeof QUALITIES)[number];
export type LossyFormat = 'mp3' | 'ogg' | 'opus';

/** About how much a second of stereo takes, in kbit/s. Opus needs less for the same sound. */
export const KBPS: Record<LossyFormat, Record<Quality, number>> = {
  mp3: { small: 128, good: 192, best: 320 },
  ogg: { small: 128, good: 192, best: 320 },
  opus: { small: 96, good: 128, best: 192 },
};
/** The settings of Vorbis (−1 … 10) that come to about those. */
const VORBIS: Record<Quality, number> = { small: 4, good: 6, best: 9 };
/** MP3 goes no higher. */
const MP3_RATE = 48_000;
/** Frames encoded at a time. */
const CHUNK = 48_000;
/** So many chunks, then the page gets a turn. */
const BREATHE = 8;
const breathe = () => new Promise((resolve) => setTimeout(resolve));

/** Audio at another rate, by the browser's own converter. */
async function atRate(channels: readonly Float32Array[], from: number, to: number): Promise<Float32Array[]> {
  const frames = channels[0]!.length;
  const ctx = new OfflineAudioContext(channels.length, Math.ceil((frames * to) / from), to);
  const buffer = ctx.createBuffer(channels.length, frames, from);
  channels.forEach((channel, c) => buffer.copyToChannel(Float32Array.from(channel), c));
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  const out = await ctx.startRendering();
  return channels.map((_, c) => out.getChannelData(c));
}

/** MP3 (LAME) or Ogg Vorbis (libvorbis), both WebAssembly, loaded on first use. `wasm`: for tests, which cannot fetch. */
async function encodeWasm(
  channels: readonly Float32Array[],
  sampleRate: number,
  format: 'mp3' | 'ogg',
  quality: Quality,
  wasm?: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>[]> {
  const common = { sampleRate, channels: channels.length as 1 | 2 };
  let encoder;
  if (format === 'mp3') {
    encoder = await createEncoder('audio/mpeg', wasm ?? mp3Wasm);
    encoder.configure({ ...common, bitrate: KBPS.mp3[quality] as 128 | 192 | 320 });
  } else {
    encoder = await createEncoder('audio/ogg', wasm ?? oggWasm);
    encoder.configure({ ...common, vbrQuality: VORBIS[quality] });
  }
  // what it gives back is its own memory, used again for the next chunk: copied
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let at = 0, n = 1; at < channels[0]!.length; at += CHUNK, n++) {
    parts.push(Uint8Array.from(encoder.encode(channels.map((channel) => channel.subarray(at, at + CHUNK)))));
    if (n % BREATHE === 0) {
      await breathe();
    }
  }
  parts.push(Uint8Array.from(encoder.finalize()));
  return parts;
}

const opusConfig = (numberOfChannels: number, quality: Quality): AudioEncoderConfig => ({
  codec: 'opus',
  sampleRate: OPUS_RATE,
  numberOfChannels,
  bitrate: KBPS.opus[quality] * 1000,
});
/** Whether this browser encodes Opus; there is no encoder of our own for it. */
export const canOpus = async (): Promise<boolean> =>
  typeof AudioEncoder !== 'undefined' &&
  AudioEncoder.isConfigSupported(opusConfig(2, 'good')).then(
    ({ supported }) => !!supported,
    () => false,
  );

async function encodeOpus(channels: readonly Float32Array[], quality: Quality): Promise<Uint8Array<ArrayBuffer>[]> {
  if (!(await canOpus())) {
    throw new AppError('export-audio.noOpus', 'This browser cannot encode Opus');
  }
  const frames = channels[0]!.length;
  const packets: { data: Uint8Array; frames: number }[] = [];
  let head: Uint8Array | undefined;
  const failed: unknown[] = [];
  const encoder = new AudioEncoder({
    output(chunk, meta) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      packets.push({ data, frames: Math.round(((chunk.duration ?? 20_000) * OPUS_RATE) / 1e6) });
      const description = meta?.decoderConfig?.description;
      if (description && !head) {
        head = ArrayBuffer.isView(description)
          ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength).slice()
          : new Uint8Array(description).slice();
      }
    },
    error: (error) => failed.push(error),
  });
  encoder.configure(opusConfig(channels.length, quality));
  // the encoder is late by a moment: silence behind the end pushes the last notes out
  const total = frames + PRE_SKIP * 4;
  for (let at = 0, n = 1; at < total && !failed.length; at += CHUNK, n++) {
    const length = Math.min(CHUNK, total - at);
    const data = new Float32Array(length * channels.length);
    channels.forEach((channel, c) => data.set(channel.subarray(at, at + length), c * length));
    const audio = new AudioData({
      format: 'f32-planar',
      sampleRate: OPUS_RATE,
      numberOfFrames: length,
      numberOfChannels: channels.length,
      timestamp: Math.round((at / OPUS_RATE) * 1e6),
      data,
    });
    encoder.encode(audio);
    audio.close();
    if (n % BREATHE === 0) {
      await breathe();
    }
  }
  if (!failed.length) {
    await encoder.flush();
    encoder.close();
  }
  if (failed.length) {
    throw failed[0];
  }
  return oggOpus(packets, { channels: channels.length, frames, head });
}

/**
 * Audio in a format that leaves out what is hardly heard, to be small. `clipped`: samples beyond full scale, which the
 * player will cut off.
 */
export async function encodeLossy(
  channels: readonly Float32Array[],
  sampleRate: number,
  format: LossyFormat,
  quality: Quality,
  wasm?: Uint8Array,
): Promise<{ data: Blob; clipped: number }> {
  const clipped = channels.reduce((sum, channel) => channel.reduce((n, v) => (Math.abs(v) > 1 ? n + 1 : n), sum), 0);
  const rate = format === 'opus' ? OPUS_RATE : format === 'mp3' ? Math.min(sampleRate, MP3_RATE) : sampleRate;
  const sound = rate === sampleRate ? channels : await atRate(channels, sampleRate, rate);
  const parts = format === 'opus' ? await encodeOpus(sound, quality) : await encodeWasm(sound, rate, format, quality, wasm);
  return { data: new Blob(parts, { type: format === 'mp3' ? 'audio/mpeg' : 'audio/ogg' }), clipped };
}
