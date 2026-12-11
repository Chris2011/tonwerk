import { AppError, type ServiceMap } from '@/plugin-api';

/** What can be chosen: what browsers commonly read. Whether one really can, decoding says. */
export const AUDIO_FILES = '.wav,.mp3,.flac,.ogg,.oga,.opus,.m4a,.aac,audio/*';
/** Samples written at a time. */
const CHUNK = 65_536;

/**
 * An audio file into the audio store, at the song's sample rate – decoded by the browser, so whatever it can play. Throws
 * `studio.cannotRead` when it cannot.
 */
export async function importAudio(
  file: File,
  store: ServiceMap['audio']['store'],
  sampleRate: number,
): Promise<{ id: string; frames: number }> {
  let decoded: AudioBuffer;
  try {
    // an offline context decodes to its own rate: the song's, so nothing is resampled while it plays
    decoded = await new OfflineAudioContext(1, 1, sampleRate).decodeAudioData(await file.arrayBuffer());
  } catch (error) {
    throw new AppError('studio.cannotRead', `The browser cannot read ${file.name}: ${String(error)}`, { name: file.name });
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
