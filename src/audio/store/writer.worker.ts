/**
 * The one worker that writes audio files (ADR-007): older Safari can write to OPFS only through a sync access handle,
 * and those exist only in workers. One request after the other; each is answered by its number.
 */
import { AUDIO_FOLDER, type WriteReply, type WriteRequest } from './writerMessages';

// Sync access handles and the worker's scope are not part of the DOM typings.
interface SyncHandle {
  write(data: ArrayBuffer, options: { at: number }): number;
  getSize(): number;
  flush(): void;
  close(): void;
}
declare const self: {
  onmessage: ((event: MessageEvent<WriteRequest>) => void) | null;
  postMessage(message: WriteReply): void;
};

const open = new Map<string, SyncHandle>();
let queue: Promise<void> = Promise.resolve();

async function run(request: WriteRequest): Promise<void> {
  const { name } = request;
  const root = await navigator.storage.getDirectory();
  const folder = await root.getDirectoryHandle(AUDIO_FOLDER, { create: true });
  if (request.op === 'open') {
    const file = (await folder.getFileHandle(name, { create: true })) as FileSystemFileHandle & {
      createSyncAccessHandle(): Promise<SyncHandle>;
    };
    open.set(name, await file.createSyncAccessHandle());
  } else if (request.op === 'remove') {
    await folder.removeEntry(name).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) {
        throw error;
      }
    });
  } else {
    const handle = open.get(name);
    if (!handle) {
      throw new Error(`${name} is not open`);
    }
    if (request.op === 'close') {
      open.delete(name);
      handle.close();
    } else {
      const written = handle.write(request.data, { at: request.at ?? handle.getSize() });
      if (written < request.data.byteLength) {
        throw new DOMException('Not everything could be written', 'QuotaExceededError');
      }
      handle.flush();
    }
  }
}

function reply(message: WriteReply): void {
  // A worker's postMessage has no target origin; the rule is meant for window.postMessage.
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  self.postMessage(message);
}

self.onmessage = ({ data: request }) => {
  const { number } = request;
  queue = queue.then(() =>
    run(request).then(
      () => reply({ number }),
      (error: unknown) => reply({ number, error: { name: error instanceof Error ? error.name : 'Error', message: String(error) } }),
    ),
  );
};
