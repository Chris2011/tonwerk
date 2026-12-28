import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { aup, sequence, type Xml } from '../fixtures/audacity';
import { readWav } from '../fixtures/wav';
import { boxOf } from './mouse';

const HISS = 0.02;
const TONE = 0.4;

/** The microphone of a noisy room: hiss all the time, and in it a tone of 0.6 s every second. */
function noisyRoom({ hiss, tone }: { hiss: number; tone: number }): void {
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
    configurable: true,
    value: async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const buffer = ctx.createBuffer(1, 5 * ctx.sampleRate, ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const at = (i / ctx.sampleRate) % 1;
        const level = Math.max(0, Math.min(1, (at - 0.4) / 0.01, (1 - at) / 0.01));
        samples[i] = hiss * (2 * Math.random() - 1) + tone * level * Math.sin(2 * Math.PI * 440 * at);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const out = ctx.createMediaStreamDestination();
      source.connect(out);
      source.start();
      return out.stream;
    },
  });
}

async function saved(page: Page, button: string): Promise<Uint8Array> {
  const download = page.waitForEvent('download');
  await page.getByTestId(button).click();
  return readFile(await (await download).path());
}

const db = (ratio: number) => 20 * Math.log10(ratio);
const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

test('acceptance: a recording is cut, cleaned and saved – the hiss is gone from the file, the tone is not', async ({ page }) => {
  await page.addInitScript(noisyRoom, { hiss: HISS, tone: TONE });
  await page.goto('/sound-editor');
  await page.getByTestId('sound-record').click();
  await expect(page.getByTestId('sound-recording')).toContainText('0:06.', { timeout: 20_000 });
  await page.getByTestId('sound-record-stop').click();
  await expect(page.getByTestId('sound-name')).toHaveText('Recording');
  const seconds = async () => Number(/0:(\d+\.\d) long/.exec(await page.getByTestId('sound-times').innerText())?.[1]);
  const recorded = await seconds();
  expect(recorded).toBeGreaterThan(5);

  const wave = await boxOf(page.getByTestId('sound-wave'));
  await page.mouse.move(wave.x + wave.width * 0.25, wave.y + wave.height / 2);
  await page.mouse.down();
  await page.mouse.move(wave.x + wave.width * 0.5, wave.y + wave.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.getByTestId('sound-delete').click();
  await expect.poll(seconds).toBeLessThan(recorded * 0.8);
  const left = await seconds();
  await page.getByTestId('sound-denoise').click();
  await expect(page.getByTestId('sound-denoise')).toBeEnabled({ timeout: 45_000 });

  const { samples, sampleRate } = readWav(await saved(page, 'sound-save-wav'));
  expect(Math.abs(samples.length / sampleRate - left)).toBeLessThan(0.1);
  // how loud each twentieth of a second is, from quiet to loud
  const step = Math.round(sampleRate / 20);
  const levels = Array.from({ length: Math.floor(samples.length / step) }, (_, i) => rms(samples.subarray(i * step, (i + 1) * step))).sort(
    (a, b) => a - b,
  );
  expect(db(levels[Math.floor(levels.length * 0.15)]! / (HISS / Math.sqrt(3)))).toBeLessThan(-9);
  expect(Math.abs(db(levels[Math.floor(levels.length * 0.75)]! / (TONE / Math.SQRT2)))).toBeLessThan(1);
});

test('acceptance: an Audacity project of several tracks sounds in the studio as its own export does', async ({ page }) => {
  const rate = 44_100;
  const length = rate;
  // noise: the slightest shift between the tracks would show
  let seed = 1;
  const sounds = Array.from({ length: 4 }, () =>
    Float32Array.from({ length }, () => 0.2 * ((seed = (seed * 48_271) % 0x7fff_ffff) / 0x3fff_ffff - 1)),
  );
  const [bass, left, right, voice] = sounds as [Float32Array, Float32Array, Float32Array, Float32Array];
  const track = (id: number, offset: number, more: NonNullable<Xml[1]>, clip: NonNullable<Xml[1]> = {}, inside: Xml[] = []): Xml => [
    'wavetrack',
    { name: `Track ${id}`, linked: 0, mute: false, solo: false, rate: { double: rate }, gain: { double: 1 }, pan: { double: 0 }, ...more },
    [['waveclip', { offset: { double: offset }, ...clip }, [sequence([{ start: 0, id }], length), ...inside]]],
  ];
  const point = (t: number, value: number): Xml => ['controlpoint', { t: { double: t }, val: { double: value } }];
  const buffer = aup(
    [
      'project',
      { version: '1.3.0', rate: { double: rate } },
      [
        track(1, 0, {}),
        track(2, 0.54609977, { linked: 1, gain: { double: 0.5 }, pan: { double: 0.4 } }),
        track(3, 0.54609977, { gain: { double: 0.5 }, pan: { double: 0.4 } }),
        track(4, 0.2, { gain: { double: 1.25 }, pan: { double: -0.5 } }, { trimLeft: { double: 0.1 } }, [
          ['envelope', { numpoints: 2 }, [point(0, 1), point(1, 0.1)]],
        ]),
        track(1, 0.7, { mute: true }),
      ],
    ],
    sounds.map((samples, i) => ({ id: i + 1, samples })),
  );
  // what Audacity's mixer makes of it: whole samples, volume times pan, the far side quieter, the envelope even in dB
  const mix = [bass, bass].map((b, side) => {
    const out = new Float32Array(Math.round(0.54609977 * rate) + length);
    out.set(b);
    [left, right][side]!.forEach((v, i) => (out[Math.round(0.54609977 * rate) + i]! += 0.5 * (side ? 1 : 0.6) * v));
    for (let i = Math.round(0.1 * rate); i < length; i++) {
      out[Math.round(0.2 * rate) + i]! += 1.25 * (side ? 0.5 : 1) * voice[i]! * 0.1 ** (i / rate);
    }
    return out;
  });

  await page.goto('/studio');
  await page.getByTestId('studio-open-audacity').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('audacity-choose').click();
  await (await chooser).setFiles({ name: 'Band.aup3', mimeType: 'application/octet-stream', buffer });
  await expect(page.getByTestId('studio-clip')).toHaveCount(4);
  await page.getByTestId('studio-export').click();
  const file = await saved(page, 'export-start');
  for (const [side, expected] of mix.entries()) {
    const { samples, sampleRate } = readWav(file, side);
    expect(sampleRate).toBe(rate);
    expect(samples.length).toBe(expected.length);
    expect(db(rms(expected.map((v, i) => v - samples[i]!)) / rms(expected))).toBeLessThan(-60);
  }
});
