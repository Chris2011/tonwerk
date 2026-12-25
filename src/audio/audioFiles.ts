import { shallowReactive } from 'vue';
import type { Disposable } from '@/shared/events';

/** What a reader made of a file: one array a channel. */
export interface Sound {
  sampleRate: number;
  channels: Float32Array<ArrayBuffer>[];
}

/** Reads audio files the browser cannot (a plugin's). */
export interface AudioReader {
  id: string;
  /** Endings with their dot, in small letters. */
  extensions: readonly string[];
  read(file: File): Promise<Sound>;
}

/** Audio files into samples. */
export interface AudioFiles {
  /** What can be chosen in a file dialog (`accept`). Whether a file really can be read, decoding says. */
  accept(): string;
  register(reader: AudioReader): Disposable;
  /** At this sample rate. The browser first; what it refuses, the readers for its ending. Throws when nobody can. */
  decode(file: File, sampleRate: number): Promise<AudioBuffer>;
}

const BROWSERS = ['.wav', '.mp3', '.flac', '.ogg', '.oga', '.opus', '.m4a', '.aac'];

/** A sound at another rate, by the browser's own resampler; more than two channels become stereo. */
function fit({ sampleRate, channels }: Sound, rate: number): Promise<AudioBuffer> {
  const frames = channels[0]?.length;
  if (!frames) {
    throw new Error('The file has no sound');
  }
  const context = new OfflineAudioContext(Math.min(2, channels.length), Math.ceil((frames * rate) / sampleRate), rate);
  const buffer = context.createBuffer(channels.length, frames, sampleRate);
  channels.forEach((samples, c) => buffer.copyToChannel(samples, c));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return context.startRendering();
}

export function createAudioFiles(): AudioFiles {
  const readers = shallowReactive<AudioReader[]>([]);
  return {
    accept: () => [...new Set([...BROWSERS, ...readers.flatMap((r) => r.extensions)]), 'audio/*'].join(','),
    register(reader) {
      readers.push(reader);
      return { dispose: () => void readers.splice(readers.indexOf(reader), 1) };
    },
    async decode(file, sampleRate) {
      try {
        // an offline context decodes to its own rate, so nothing is resampled while it plays
        return await new OfflineAudioContext(1, 1, sampleRate).decodeAudioData(await file.arrayBuffer());
      } catch (error) {
        const name = file.name.toLowerCase();
        const reader = readers.find((r) => r.extensions.some((ending) => name.endsWith(ending)));
        if (!reader) {
          throw error;
        }
        return fit(await reader.read(file), sampleRate);
      }
    },
  };
}
