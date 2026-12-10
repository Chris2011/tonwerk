/** The folder of all audio files in the browser's private file system (OPFS). */
export const AUDIO_FOLDER = 'audio';

/** What the writer worker is asked to do. `write` without `at` appends. */
export type WriteRequest = { number: number; name: string } & (
  | { op: 'open' }
  | { op: 'close' }
  | { op: 'remove' }
  | { op: 'write'; data: ArrayBuffer; at?: number }
);

export interface WriteReply {
  number: number;
  /** Set when it failed: the name of the exception, e.g. `QuotaExceededError`. */
  error?: { name: string; message: string };
}
