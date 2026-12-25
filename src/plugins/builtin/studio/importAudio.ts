import { AppError, type ServiceMap } from '@/plugin-api';

/** Samples written at a time. */
const CHUNK = 65_536;

/**
 * An audio file into the audio store, at the song's sample rate. Throws `studio.cannotRead` when neither the browser nor
 * a plugin can read it.
 */
export async function importAudio(
  file: File,
  { store, files }: Pick<ServiceMap['audio'], 'store' | 'files'>,
  sampleRate: number,
): Promise<{ id: string; frames: number }> {
  let decoded: AudioBuffer;
  try {
    decoded = await files.decode(file, sampleRate);
  } catch (error) {
    throw new AppError('studio.cannotRead', `Cannot read ${file.name}: ${String(error)}`, { name: file.name });
  }
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, c) => decoded.getChannelData(c));
  const writer = await store.create({ sampleRate, channels: channels.length });
  try {
    for (let at = 0; at < decoded.length; at += CHUNK) {
      writer.write(channels.map((samples) => samples.subarray(at, at + CHUNK)));
    }
    const { id, frames } = await writer.finish();
    return { id, frames };
  } catch (error) {
    await writer.discard().catch(() => {});
    throw error;
  }
}

/** A track's name from a file's: without its ending. */
export const trackName = (file: { name: string }): string => file.name.replace(/\.[^.]+$/, '').trim() || file.name;
