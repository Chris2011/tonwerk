import type { PluginContext } from '@/plugin-api';
import { measureLoudness, type Loudness } from './loudness';
import { encodeWav, fileName, type WavBits } from './wav';

export interface ExportOptions {
  bits: WavBits;
  /** One file a track as well as the mix. */
  stems: boolean;
  /** The loudness the mix is brought to (LUFS); none: as it is. */
  target?: number;
}

/** Where a peak may go at most when the song is made louder, for players that turn it into MP3 or AAC (dBTP). */
export const CEILING_DBTP = -1;

export interface ExportResult {
  files: number;
  clipped: number;
  /** The mix as exported. */
  loudness: Loudness;
  /** How much quieter than the target it stayed, because louder its peaks would go over the ceiling (dB; 0: reached). */
  short: number;
}

/** How much to turn the mix up or down for the target: never so far that a peak goes over the ceiling. */
export function gainFor({ integrated, truePeak }: Loudness, target?: number): number {
  if (target === undefined || integrated === -Infinity) {
    return 0;
  }
  return Math.min(target - integrated, CEILING_DBTP - truePeak);
}

/** Browsers take files given one right after the other as an attack; a little pause between them. */
const BETWEEN_MS = 400;

function download(data: ArrayBuffer, name: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The open song as WAV files to download: the mix, and with `stems` a file for each track that is not muted. */
export async function exportAudio(ctx: PluginContext, { bits, stems, target }: ExportOptions): Promise<ExportResult> {
  const player = ctx.services.get('player');
  const project = ctx.project.get();
  const files: { name: string; trackId?: string }[] = [{ name: fileName(project.title) }];
  if (stems) {
    const audible = project.tracks.filter(
      (t) => t.kind === 'audio' && t.clips.length && !t.mute && !project.tracks.some((f) => f.id === t.folder && f.mute),
    );
    files.push(...audible.map((t) => ({ name: fileName(project.title, t.name), trackId: t.id })));
  }
  let clipped = 0;
  let gain = 1;
  let result = { loudness: { integrated: -Infinity, range: 0, truePeak: -Infinity }, short: 0 };
  for (const [i, { name, trackId }] of files.entries()) {
    const buffer = await player.render({ trackId });
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
    if (i === 0) {
      const measured = measureLoudness(channels, buffer.sampleRate);
      const db = gainFor(measured, target);
      gain = 10 ** (db / 20);
      const loudness = { ...measured, integrated: measured.integrated + db, truePeak: measured.truePeak + db };
      result = { loudness, short: target === undefined || loudness.integrated === -Infinity ? 0 : target - loudness.integrated };
    }
    // the stems by as much as the mix, so that they still add up to it
    if (gain !== 1) {
      channels.forEach((channel) => channel.forEach((v, k) => (channel[k] = v * gain)));
    }
    const wav = encodeWav(channels, buffer.sampleRate, bits);
    clipped += i === 0 ? wav.clipped : 0;
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, BETWEEN_MS));
    }
    download(wav.data, name);
  }
  return { files: files.length, clipped, ...result };
}
