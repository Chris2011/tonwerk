import { AppError } from '@/shared/errors';
import { AUDIO_FOLDER, type WriteReply, type WriteRequest } from './writerMessages';

/** Where audio files live, as far as the store cares. Failing to write throws `audio.full` or `audio.failed`. */
export interface AudioFiles {
  /** Whether files can be kept at all (not in some private windows). */
  available(): Promise<boolean>;
  /** Opens a new file to write. */
  open(name: string): Promise<OpenFile>;
  /** A file to read, or undefined when there is none. */
  read(name: string): Promise<File | undefined>;
  list(): Promise<File[]>;
  remove(name: string): Promise<void>;
}

export interface OpenFile {
  /** Writes at a place, or at the end. The buffer is handed over: do not use it afterwards. */
  write(data: ArrayBuffer, at?: number): Promise<void>;
  close(): Promise<void>;
}

const isNotFound = (error: unknown) => error instanceof DOMException && error.name === 'NotFoundError';

type Ask = WriteRequest extends infer R ? (R extends unknown ? Omit<R, 'number'> : never) : never;

/** Audio files in the browser's private file system: written by one worker, read directly – also while another tab reads. */
export function opfsFiles(): AudioFiles {
  let worker: Worker | undefined;
  let number = 0;
  const waiting = new Map<number, { resolve: () => void; reject: (error: AppError) => void }>();

  function ask(request: Ask): Promise<void> {
    if (!worker) {
      worker = new Worker(new URL('./writer.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { number: n, error } }: MessageEvent<WriteReply>) => {
        const asked = waiting.get(n);
        waiting.delete(n);
        if (!error) {
          asked?.resolve();
        } else {
          const code = error.name === 'QuotaExceededError' ? 'audio.full' : 'audio.failed';
          asked?.reject(new AppError(code, error.message, { detail: error.message }));
        }
      };
      worker.onerror = ({ message }) => {
        waiting.forEach(({ reject }) => reject(new AppError('audio.failed', message, { detail: message })));
        waiting.clear();
        worker = undefined;
      };
    }
    const message = { ...request, number: ++number } as WriteRequest;
    const target = worker;
    return new Promise((resolve, reject) => {
      waiting.set(message.number, { resolve, reject });
      target.postMessage(message, message.op === 'write' ? [message.data] : []);
    });
  }

  const folder = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(AUDIO_FOLDER, { create: true });

  return {
    async available() {
      try {
        await folder();
        return true;
      } catch {
        return false;
      }
    },
    async open(name) {
      await ask({ op: 'open', name });
      return {
        write: (data, at) => ask({ op: 'write', name, data, at }),
        close: () => ask({ op: 'close', name }),
      };
    },
    async read(name) {
      try {
        return await (await (await folder()).getFileHandle(name)).getFile();
      } catch (error) {
        if (isNotFound(error)) {
          return undefined;
        }
        throw error;
      }
    },
    async list() {
      const files: File[] = [];
      for await (const entry of (await folder()).values()) {
        if (entry.kind === 'file') {
          files.push(await entry.getFile());
        }
      }
      return files;
    },
    remove: (name) => ask({ op: 'remove', name }),
  };
}
