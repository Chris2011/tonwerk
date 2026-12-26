import type { Sound } from '@/plugin-api';
import { decode, type LibAv } from './decode';
// files of their own, not bundled: the LGPL lets everybody put another build in their place
import decoderUrl from './decoder/decoder.js?url';
import wasmUrl from './decoder/decoder.wasm?url';

export type Answer = { sound: Sound } | { error: string };

/** Decodes one file; the worker ends with it, and its memory. */
self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  const answer = (message: Answer, moved: Transferable[] = []) => self.postMessage(message, { transfer: moved });
  try {
    const { default: load } = (await import(/* @vite-ignore */ decoderUrl)) as {
      default: (options: { wasmurl: string }) => Promise<LibAv>;
    };
    const sound = await decode(await load({ wasmurl: new URL(wasmUrl, self.location.href).href }), file, 'file');
    answer(
      { sound },
      sound.channels.map((samples) => samples.buffer),
    );
  } catch (error) {
    answer({ error: String(error) });
  }
};
