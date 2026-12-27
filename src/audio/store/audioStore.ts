import { AppError } from '@/shared/errors';
import type { AudioFiles } from './opfsFiles';
import { FRAMES_PER_PEAK, PeakBuilder } from './peaks';
import { bytesOf, deinterleave, formatOf, framesIn, HEADER_BYTES, wavHeader, type AudioFormat } from './wav';

/** A stored recording or imported file; clips name it by `id` (`AudioClip.sourceId`). */
export interface AudioSource extends AudioFormat {
  id: string;
  /** Its length in frames (samples a channel). */
  frames: number;
}

/** A recording on its way into the store. */
export interface AudioWriter {
  id: string;
  /** The next samples, one array a channel. Never waits: they are written about once a second. */
  write(channels: readonly Float32Array[]): void;
  /** Once what was written before is on the disk – for a source faster than that, which would fill the memory. */
  written(): Promise<void>;
  /** Writes what is left and closes the file; what was lost to a full disk is not in its length. */
  finish(): Promise<AudioSource>;
  /** Throws the recording away. */
  discard(): Promise<void>;
}

export type AudioStore = ReturnType<typeof createAudioStore>;

/** Frames read at a time to work out a missing waveform. */
const SCAN_FRAMES = 480_000;
/** Files no project uses are deleted once they are this old: a crashed recording can still be found until then. */
const UNUSED_MS = 7 * 86_400_000;

const audioFile = (id: string) => `${id}.wav`;
const peaksFile = (id: string) => `${id}.peaks`;

/** A source to play: perhaps a copy at another rate. */
export interface PlayableSource extends AudioSource {
  originalRate: number;
}

/** Recordings and imported audio on the device (ADR-007): written as they come, read piece by piece, with their waveform. */
export function createAudioStore(files: AudioFiles) {
  /** Formats of the sources read so far; a stored file never changes. */
  const formats = new Map<string, AudioFormat>();
  /** Copies at another rate being made now: the clips of one recording ask for the same one at the same time. */
  const copying = new Map<string, Promise<void>>();

  async function opened(id: string): Promise<{ file: File; format: AudioFormat }> {
    const file = await files.read(audioFile(id));
    const format = formats.get(id) ?? (file && formatOf(await file.slice(0, HEADER_BYTES).arrayBuffer()));
    if (!file || !format) {
      throw new AppError('audio.notFound', 'The audio is not on this device', { id });
    }
    formats.set(id, format);
    return { file, format };
  }

  /** `count` frames from frame `start`, one array a channel – fewer at the end of the source. */
  async function read(id: string, start: number, count: number): Promise<Float32Array<ArrayBuffer>[]> {
    const { file, format } = await opened(id);
    const from = HEADER_BYTES + bytesOf(Math.max(0, start), format);
    const frames = Math.max(0, Math.min(count, framesIn(file.size, format) - Math.max(0, start)));
    const bytes = await file.slice(from, from + bytesOf(frames, format)).arrayBuffer();
    return deinterleave(new Float32Array(bytes), format.channels);
  }

  async function info(id: string): Promise<AudioSource> {
    const { file, format } = await opened(id);
    return { id, ...format, frames: framesIn(file.size, format) };
  }

  async function savePeaks(id: string, peaks: Int16Array<ArrayBuffer>): Promise<void> {
    const file = await files.open(peaksFile(id));
    try {
      await file.write(peaks.slice().buffer);
    } finally {
      await file.close();
    }
  }

  async function remove(id: string): Promise<void> {
    formats.delete(id);
    await files.remove(audioFile(id));
    await files.remove(peaksFile(id));
  }

  const store = {
    available: () => files.available(),
    read,
    info,
    remove,

    /** The stored file of a source as it is (a WAV), e.g. to put it in an archive; throws `audio.notFound`. */
    async file(id: string): Promise<Blob> {
      return (await opened(id)).file;
    },

    /**
     * Keeps a WAV file as a source under its id – one from an archive; one already there stays as it is. Throws
     * `audio.invalid` for an id that is no plain name or a file this store did not write.
     */
    async put(id: string, data: Blob): Promise<void> {
      if (!/^[\w-]{1,80}$/.test(id) || !formatOf(await data.slice(0, HEADER_BYTES).arrayBuffer())) {
        throw new AppError('audio.invalid', 'Not a recording of this app', { id });
      }
      if (await files.read(audioFile(id))) {
        return;
      }
      const file = await files.open(audioFile(id));
      try {
        const PIECE = 8 << 20;
        for (let at = 0; at < data.size; at += PIECE) {
          await file.write(await data.slice(at, at + PIECE).arrayBuffer());
        }
      } finally {
        await file.close();
      }
    },

    /** Room left for audio, in bytes; undefined when the browser does not say. */
    async free(): Promise<number | undefined> {
      const { quota, usage } = (await navigator.storage?.estimate?.()) ?? {};
      return quota === undefined ? undefined : Math.max(0, quota - (usage ?? 0));
    },

    /** Begins a recording. `onError`: it can no longer be written (the disk is full …) – finish it, the rest is safe. */
    async create(format: AudioFormat, onError?: (error: AppError) => void, id: string = crypto.randomUUID()): Promise<AudioWriter> {
      if (!(await files.available())) {
        throw new AppError('audio.noStorage', 'This browser keeps no files (a private window?)');
      }
      // asks the browser not to clear the recordings by itself when the disk gets full
      void navigator.storage?.persist?.().catch(() => false);
      const file = await files.open(audioFile(id));
      await file.write(wavHeader(format, 0));

      const peaks = new PeakBuilder();
      const size = format.sampleRate * format.channels;
      let buffer = new Float32Array(size);
      let filled = 0;
      /** Frames on the disk so far. */
      let written = 0;
      let failure: AppError | undefined;
      let queue: Promise<void> = Promise.resolve();

      function flush(): void {
        const data = buffer.slice(0, filled).buffer;
        buffer = new Float32Array(size);
        filled = 0;
        queue = queue
          .then(async () => {
            const frames = data.byteLength / bytesOf(1, format);
            if (!failure && frames) {
              await file.write(data);
              written += frames;
            }
          })
          .catch((error: AppError) => {
            failure = error;
            onError?.(error);
          });
      }

      return {
        id,
        write(channels) {
          const frames = channels[0]?.length ?? 0;
          peaks.add(channels);
          for (let i = 0; i < frames; i++) {
            for (let c = 0; c < format.channels; c++) {
              buffer[filled++] = channels[c]?.[i] ?? 0;
            }
            if (filled === size) {
              flush();
            }
          }
        },
        written: () => queue,
        async finish() {
          flush();
          await queue;
          // both only nice to have: the length is known from the file, the waveform can be worked out again
          await file.write(wavHeader(format, written), 0).catch(() => {});
          await file.close();
          if (!failure) {
            await savePeaks(id, peaks.done()).catch(() => {});
          }
          return info(id);
        },
        async discard() {
          await queue;
          await file.close();
          await remove(id);
        },
      };
    },

    /** The waveform: lowest and highest sample of every `FRAMES_PER_PEAK` frames, ±32767 (`peaks.ts`). */
    async peaks(id: string): Promise<Int16Array<ArrayBuffer>> {
      const { frames } = await info(id);
      const stored = await files.read(peaksFile(id));
      if (stored && stored.size === Math.ceil(frames / FRAMES_PER_PEAK) * 4) {
        return new Int16Array(await stored.arrayBuffer());
      }
      // a crash, or a full disk: worked out from the audio
      const builder = new PeakBuilder();
      for (let at = 0; at < frames; at += SCAN_FRAMES) {
        builder.add(await read(id, at, SCAN_FRAMES));
      }
      const peaks = builder.done();
      await remade(id, peaks);
      return peaks;
    },

    /**
     * The source at the rate of the device: itself, or a copy kept next to it – resampled as a whole, since pieces
     * resampled on their own click where they meet. The copy may be cleared any time; it is made anew.
     */
    async atRate(id: string, sampleRate: number): Promise<PlayableSource> {
      const original = await info(id);
      if (original.sampleRate === sampleRate) {
        return { ...original, originalRate: sampleRate };
      }
      const copyId = `${id}@${sampleRate}`;
      const copy = async () => {
        const frames = Math.ceil((original.frames * sampleRate) / original.sampleRate);
        const there = await info(copyId).catch(() => undefined);
        // fewer frames: the app was closed while it was made
        if (there?.frames !== frames) {
          await remove(copyId);
          const samples = await resampled(await read(id, 0, original.frames), original.sampleRate, sampleRate, frames);
          const writer = await store.create({ sampleRate, channels: original.channels }, undefined, copyId);
          writer.write(samples);
          await writer.finish();
        }
      };
      const made = copying.get(copyId) ?? copy().finally(() => copying.delete(copyId));
      copying.set(copyId, made);
      await made;
      return { ...(await info(copyId)), originalRate: original.sampleRate };
    },

    /** Deletes files that are a week old and that nothing uses. */
    async clean(isUsed: (id: string) => boolean, now = Date.now()): Promise<void> {
      for (const { name, lastModified } of await files.list()) {
        const id = name.replace(/\.\w+$/, '');
        if (now - lastModified > UNUSED_MS && !isUsed(id)) {
          await files.remove(name);
        }
      }
    },
  };
  return store;

  async function remade(id: string, peaks: Int16Array<ArrayBuffer>): Promise<void> {
    await files
      .remove(peaksFile(id))
      .then(() => savePeaks(id, peaks))
      .catch(() => {});
  }
}

/** Audio at another rate. shortcut: the whole source in memory (a minute of stereo is 23 MB), enough for songs. */
async function resampled(channels: Float32Array<ArrayBuffer>[], from: number, to: number, frames: number): Promise<Float32Array[]> {
  if (!frames) {
    return channels;
  }
  const ctx = new OfflineAudioContext(channels.length, frames, to);
  const buffer = ctx.createBuffer(channels.length, channels[0]!.length, from);
  channels.forEach((samples, c) => buffer.copyToChannel(samples, c));
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  const out = await ctx.startRendering();
  return channels.map((_, c) => out.getChannelData(c));
}
