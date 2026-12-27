import { AppError, measureLoudness, timelineOf, type Loudness, type PluginContext } from '@/plugin-api';
import { encodeFlac } from './flac';
import { encodeLossy, type Quality } from './lossy';
import { encodeWav, fileName, wholeSamples, type AudioFormat, type WavBits } from './wav';

/** A stretch of the song, and what its file is called after. */
export interface ExportPart {
  startTick: number;
  endTick: number;
  name?: string;
}

export interface ExportOptions {
  format: AudioFormat;
  /** For WAV and FLAC. FLAC has no 32 bits: it gets 24. */
  bits: WavBits;
  /** For MP3, OGG and Opus. */
  quality: Quality;
  /** One file a track as well as the mix. */
  stems: boolean;
  /** The loudness the mix is brought to (LUFS); none: as it is. */
  target?: number;
  /** Only this part of the song; none: all of it. */
  part?: ExportPart;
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

/** The sound of a part, exactly as long as it is (a loop stays one), quiet where the song has ended. */
export function cut(channels: readonly Float32Array[], from: number, to: number): Float32Array<ArrayBuffer>[] {
  return channels.map((channel) => {
    const out = new Float32Array(to - from);
    out.set(channel.subarray(from, to));
    return out;
  });
}

/** What a sound is written as. */
export type FileOptions = Pick<ExportOptions, 'format' | 'bits' | 'quality'>;

async function encode(
  channels: readonly Float32Array[],
  sampleRate: number,
  { format, bits, quality }: FileOptions,
): Promise<{ data: BlobPart; clipped: number }> {
  if (format === 'wav') {
    return encodeWav(channels, sampleRate, bits);
  }
  if (format !== 'flac') {
    return encodeLossy(channels, sampleRate, format, quality);
  }
  const whole = bits === 16 ? 16 : 24;
  const { samples, clipped } = wholeSamples(channels, whole);
  return { data: await encodeFlac(samples, sampleRate, whole), clipped };
}

/** Where the ending of a file is not its type. */
const TYPES: Partial<Record<AudioFormat, string>> = { mp3: 'mpeg', opus: 'ogg' };
function download(data: BlobPart, name: string, format: AudioFormat): void {
  const url = URL.createObjectURL(new Blob([data], { type: `audio/${TYPES[format] ?? format}` }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Any sound as a file to download, e.g. a recording cut in the sound editor. */
export async function saveSound(channels: readonly Float32Array[], sampleRate: number, name: string, options: FileOptions) {
  const { data, clipped } = await encode(channels, sampleRate, options);
  download(data, fileName(options.format, name), options.format);
  return { clipped };
}

/** The open song, or a part of it, as files to download: the mix, and with `stems` a file for each track that is not muted. */
export async function exportAudio(ctx: PluginContext, options: ExportOptions): Promise<ExportResult> {
  const { format, stems, target, part } = options;
  const player = ctx.services.get('player');
  const project = ctx.project.get();
  const called = [project.title, part?.name ?? ''];
  const files: { name: string; trackId?: string }[] = [{ name: fileName(format, ...called) }];
  if (stems) {
    const audible = project.tracks.filter(
      (t) => t.kind === 'audio' && t.clips.length && !t.mute && !project.tracks.some((f) => f.id === t.folder && f.mute),
    );
    files.push(...audible.map((t) => ({ name: fileName(format, ...called, t.name), trackId: t.id })));
  }
  let clipped = 0;
  let gain = 1;
  let result = { loudness: { integrated: -Infinity, range: 0, truePeak: -Infinity }, short: 0 };
  for (const [i, { name, trackId }] of files.entries()) {
    const buffer = await player.render({ trackId });
    let channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
    if (part) {
      // shortcut: the whole song rendered for a part of it, so that what rings on from before is in it; fine for songs
      const timeline = timelineOf(project);
      const frameOf = (tick: number) => Math.round((timeline.ms(tick) / 1000) * buffer.sampleRate);
      if (i === 0 && frameOf(part.startTick) >= buffer.length) {
        throw new AppError('export-audio.silent', 'The song has ended before this part');
      }
      channels = cut(channels, frameOf(part.startTick), frameOf(part.endTick));
    }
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
    const file = await encode(channels, buffer.sampleRate, options);
    clipped += i === 0 ? file.clipped : 0;
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, BETWEEN_MS));
    }
    download(file.data, name, format);
  }
  return { files: files.length, clipped, ...result };
}
