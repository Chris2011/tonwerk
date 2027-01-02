import { readFileSync, readdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { createMp3Encoder } from 'wasm-media-encoders';
import { drumHit, SAMPLE_RATE } from './signals';

/** When (in beats), which note, how long (in beats). */
export type Played = [beat: number, pitch: number, beats: number];
export const BPM = 110;
const BARS = 12;

/** A guitar: a riff on the low strings, a picked chord, strummed chords, over and over. */
const RIFF = [40, 43, 45, 43, 47, 45, 43, 40];
const PICKED = [45, 52, 57, 60, 64, 60, 57, 52];
const STRUMMED = [
  [43, 47, 50, 55, 59, 67],
  [48, 52, 55, 60, 64],
];
export const GUITAR: Played[] = Array.from({ length: BARS }, (_, bar): Played[] =>
  bar % 3 === 2
    ? STRUMMED.flatMap((chord, half) => chord.map((pitch): Played => [bar * 4 + half * 2, pitch, 1.9]))
    : (bar % 3 ? PICKED : RIFF).map((pitch, i): Played => [bar * 4 + i / 2, pitch, bar % 3 ? 1.5 : 0.48]),
).flat();
const ROOTS = [28, 33, 31];
const BASS: Played[] = Array.from({ length: BARS * 4 }, (_, beat): Played => [beat, ROOTS[Math.floor(beat / 4) % 3]!, 0.95]);

const SOUNDS = 'src/plugins/builtin/sounds/samples';
const samplesOf = (name: string): [number, string][] =>
  readdirSync(`${SOUNDS}/${name}`)
    .filter((file) => file.endsWith('.mp3'))
    .map((file) => [parseInt(file), readFileSync(`${SOUNDS}/${name}/${file}`).toString('base64')]);

/** Recorded notes of Tonwerk's own sounds as one stereo sound, mixed by the browser of the page. */
async function render(page: Page, notes: Played[], sound: string, gain: number, pan: number): Promise<Float32Array[]> {
  const seconds = (BARS * 4 * 60) / BPM + 1;
  const channels = await page.evaluate(
    async (song) => {
      const ctx = new OfflineAudioContext(2, Math.ceil(song.seconds * song.rate), song.rate);
      const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
      const buffers = await Promise.all(song.samples.map(async ([key, data]) => [key, await ctx.decodeAudioData(bytes(data))] as const));
      const side = new StereoPannerNode(ctx, { pan: song.pan });
      side.connect(ctx.destination);
      for (const [at, pitch, beats] of song.notes) {
        const [key, buffer] = buffers.reduce((a, b) => (Math.abs(b[0] - pitch) < Math.abs(a[0] - pitch) ? b : a));
        const [start, end] = [at * song.beat, (at + beats) * song.beat];
        const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: 2 ** ((pitch - key) / 12) });
        const level = new GainNode(ctx, { gain: song.gain });
        level.gain.setValueAtTime(song.gain, end - 0.03);
        level.gain.linearRampToValueAtTime(0, end);
        source.connect(level).connect(side);
        source.start(start);
        source.stop(end);
      }
      const out = await ctx.startRendering();
      // as text: a list of a million numbers is slow to hand over
      return [0, 1].map((c) => {
        const data = new Uint8Array(out.getChannelData(c).buffer);
        let text = '';
        for (let i = 0; i < data.length; i += 8192) {
          text += String.fromCharCode(...data.subarray(i, i + 8192));
        }
        return btoa(text);
      });
    },
    { notes, samples: samplesOf(sound), rate: SAMPLE_RATE, seconds, beat: 60 / BPM, gain, pan },
  );
  return channels.map((text) => new Float32Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer));
}

function drums(length: number): Float32Array {
  const out = new Float32Array(length);
  const step = (SAMPLE_RATE * 60) / BPM / 2;
  for (let i = 0; i < BARS * 8; i++) {
    const hits = [['hihat', 0.25] as const, ...(i % 4 === 0 ? [['kick', 0.5] as const] : i % 4 === 2 ? [['snare', 0.4] as const] : [])];
    for (const [drum, gain] of hits) {
      const at = Math.round(i * step);
      drumHit(drum, SAMPLE_RATE / 4, i + 1).forEach((v, n) => (out[at + n]! += gain * v));
    }
  }
  return out;
}

/** Drums, bass and guitar as an MP3 of 192 kbit/s – or the guitar alone. */
export async function bandMp3(page: Page, alone = false): Promise<Buffer> {
  const guitar = await render(page, GUITAR, 'steel', 0.45, 0.25);
  if (!alone) {
    const bass = await render(page, BASS, 'bass', 0.6, 0);
    const beat = drums(guitar[0]!.length);
    guitar.forEach((channel, c) => channel.forEach((v, i) => (channel[i] = v + bass[c]![i]! + beat[i]!)));
  }
  const peak = guitar.reduce((most, channel) => channel.reduce((a, v) => Math.max(a, Math.abs(v)), most), 0);
  guitar.forEach((channel) => channel.forEach((v, i) => (channel[i] = (v * 0.9) / peak)));
  const encoder = await createMp3Encoder();
  encoder.configure({ sampleRate: SAMPLE_RATE, channels: 2, bitrate: 192 });
  return Buffer.concat([Buffer.from(encoder.encode(guitar)), Buffer.from(encoder.finalize())]);
}
