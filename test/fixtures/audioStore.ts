import type { ServiceMap } from '@/plugin-api';

/** An audio store in memory, with what was written. */
export function audioStore() {
  const sources = new Map<string, { sampleRate: number; channels: Float32Array[] }>();
  const store = {
    free: async () => undefined,
    remove: async (id: string) => void sources.delete(id),
    async create({ sampleRate, channels: count }: { sampleRate: number; channels: number }) {
      const id = crypto.randomUUID();
      const parts: Float32Array[][] = Array.from({ length: count }, () => []);
      return {
        id,
        write: (channels: readonly Float32Array[]) => parts.forEach((part, c) => part.push(channels[c]!.slice())),
        written: async () => {},
        async finish() {
          const channels = parts.map((part) => Float32Array.from(part.flatMap((p) => [...p])));
          sources.set(id, { sampleRate, channels });
          return { id, sampleRate, channels: count, frames: channels[0]!.length };
        },
        discard: async () => {},
      };
    },
  };
  return { store: store as unknown as ServiceMap['audio']['store'], sources };
}
