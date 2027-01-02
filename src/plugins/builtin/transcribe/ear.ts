import { shallowRef } from 'vue';
import { AppError } from '@/plugin-api';
import type { Told } from './hear.worker';
import { RATE, type Activity } from './pieces';

/** Hears one sound at a time, in a worker; `progress` is 0 … 1 while it does. */
export function createEar() {
  const progress = shallowRef<number>();
  let stop = () => {};

  /** One channel at the model's rate, by the browser's own resampler. */
  async function monoOf(channels: Float32Array<ArrayBuffer>[], rate: number): Promise<Float32Array<ArrayBuffer>> {
    const frames = channels[0]?.length ?? 0;
    const context = new OfflineAudioContext(1, Math.max(1, Math.ceil((frames * RATE) / rate)), RATE);
    const buffer = context.createBuffer(channels.length, Math.max(1, frames), rate);
    channels.forEach((samples, c) => buffer.copyToChannel(samples, c));
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    return (await context.startRendering()).getChannelData(0);
  }

  async function hear(channels: Float32Array<ArrayBuffer>[], rate: number): Promise<Activity> {
    if (progress.value !== undefined) {
      throw new AppError('transcribe.busy', 'Another recording is being heard');
    }
    progress.value = 0;
    try {
      const samples = await monoOf(channels, rate);
      return await new Promise<Activity>((resolve, reject) => {
        const worker = new Worker(new URL('./hear.worker.ts', import.meta.url), { type: 'module' });
        const end = (settle: () => void) => {
          worker.terminate();
          settle();
        };
        const fail = (reason: string) => end(() => reject(new AppError('transcribe.failed', reason)));
        stop = () => end(() => reject(new AppError('transcribe.stopped', 'Stopped')));
        worker.onmessage = ({ data }: MessageEvent<Told>) => {
          if ('done' in data) {
            progress.value = data.done;
          } else if ('activity' in data) {
            end(() => resolve(data.activity));
          } else {
            fail(data.error);
          }
        };
        worker.onerror = (event) => fail(event.message);
        worker.postMessage(samples, [samples.buffer]);
      });
    } finally {
      progress.value = undefined;
      stop = () => {};
    }
  }
  return { progress, hear, stop: () => stop() };
}
export type Ear = ReturnType<typeof createEar>;
