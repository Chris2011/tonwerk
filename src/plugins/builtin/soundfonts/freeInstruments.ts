import { shallowRef } from 'vue';
import { AppError, zip, type PluginContext } from '@/plugin-api';
import type { Fonts } from './fonts';

/** What an instrument is; the page puts them together by it, in this order. */
export const KINDS = ['keys', 'strings', 'plucked', 'wind', 'brass', 'struck', 'drums'] as const;

/** One of `free.json` (`scripts/fetch-instruments-list.mjs`). */
export interface FreeInstrument {
  /** Its names are `soundfonts.free.names.<id>`. */
  id: string;
  kind: (typeof KINDS)[number];
  /** Another way to play the same – short, plucked: only pro mode offers it. */
  pro?: boolean;
  from: string;
  /** The text that says which recording plays where, and the files that belong to it. */
  sfz: string;
  files: string[];
  bytes: number;
}
export interface FreeSource {
  repo: string;
  sha: string;
  by: string;
}

/** Files at a time: more only wait for each other. */
const AT_ONCE = 6;
const TRIES = 3;
const PAUSE_MS = 1000;

/** The list comes with the app: looking at it asks nobody. */
export const freeList = async () =>
  (await import('./free.json')).default as { sources: Record<string, FreeSource>; instruments: FreeInstrument[] };

const encoded = (path: string) => path.split('/').map(encodeURIComponent).join('/');

/** Instruments recorded and given away by others, fetched from GitHub one at a time and kept like a font of one's own. */
export function createFreeInstruments(ctx: Pick<PluginContext, 'i18n'>, fonts: Pick<Fonts, 'files' | 'add'>, pauseMs = PAUSE_MS) {
  /** The one on its way; `done`: 0 … 1. */
  const loading = shallowRef<{ id: string; done: number }>();
  let stopping: AbortController | undefined;

  async function fetchFile(address: string, signal: AbortSignal): Promise<Blob> {
    for (let left = TRIES; ; left--) {
      try {
        const response = await fetch(address, { signal });
        if (response.ok) {
          return await response.blob();
        }
        throw new Error(`${response.status} ${address}`);
      } catch (error) {
        if (signal.aborted || left === 1) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, pauseMs));
      }
    }
  }

  return {
    loading,
    stop: () => stopping?.abort(),

    /** Fetches an instrument, unless it is there; the id of its font. Throws `soundfonts.notFetched`, `.stopped`, `.busy` or what `add` throws. */
    async get(id: string): Promise<string> {
      const { sources, instruments } = await freeList();
      const wanted = instruments.find((i) => i.id === id);
      if (!wanted) {
        throw new AppError('soundfonts.unknown', `No free instrument "${id}"`);
      }
      const there = fonts.files.value.find((f) => f.free === id);
      if (there) {
        return there.id;
      }
      if (loading.value) {
        throw new AppError('soundfonts.busy', 'Another instrument is on its way');
      }
      const { signal } = (stopping = new AbortController());
      loading.value = { id, done: 0 };
      try {
        const name = ctx.i18n.t(`soundfonts.free.names.${id}`);
        const { repo, sha } = sources[wanted.from]!;
        const paths = [wanted.sfz, ...wanted.files];
        const got: Blob[] = [];
        let bytes = 0;
        let next = 0;
        const work = async () => {
          while (next < paths.length) {
            const at = next++;
            got[at] = await fetchFile(`https://raw.githubusercontent.com/${repo}/${sha}/${encoded(paths[at]!)}`, signal);
            bytes += got[at].size;
            loading.value = { id, done: Math.min(1, bytes / wanted.bytes) };
          }
        };
        try {
          await Promise.all(Array.from({ length: AT_ONCE }, work));
        } catch (error) {
          const stopped = signal.aborted;
          stopping.abort();
          throw new AppError(stopped ? 'soundfonts.stopped' : 'soundfonts.notFetched', String(error), { name });
        }
        // the reader takes the name of a sound from its text
        const nameOf = (path: string) => (path === wanted.sfz ? path.replace(/[^/]+$/, `${name}.sfz`) : path);
        const packed = await zip(paths.map((path, i) => ({ name: nameOf(path), data: got[i]! })));
        return await fonts.add(new File([packed], `${name}.zip`), id);
      } finally {
        loading.value = undefined;
      }
    },
  };
}
export type FreeInstruments = ReturnType<typeof createFreeInstruments>;
