import type { PluginContext } from '@/plugin-api';
import { encodeWav, fileName, type WavBits } from './wav';

export interface ExportOptions {
  bits: WavBits;
  /** One file a track as well as the mix. */
  stems: boolean;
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
export async function exportAudio(ctx: PluginContext, { bits, stems }: ExportOptions): Promise<{ files: number; clipped: number }> {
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
  for (const [i, { name, trackId }] of files.entries()) {
    const buffer = await player.render({ trackId });
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
    const wav = encodeWav(channels, buffer.sampleRate, bits);
    clipped += i === 0 ? wav.clipped : 0;
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, BETWEEN_MS));
    }
    download(wav.data, name);
  }
  return { files: files.length, clipped };
}
