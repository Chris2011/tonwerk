import { shallowRef } from 'vue';
import type { ServiceMap } from '@/plugin-api';
import { readPieces, type EditedSound } from './pieces';

/** Read and handed to the audio clock at a time, and how far ahead of the ear (seconds). */
const CHUNK = 2;
const AHEAD = 4;

/** Plays a part of a sound, read piece by piece, so that a long recording starts at once. */
export function createPlayback({ engine, store, song, transport }: ServiceMap['audio']) {
  const playing = shallowRef(false);
  let sources = new Set<AudioBufferSourceNode>();
  let run = 0;
  let began: { at: number; time: number; rate: number; to: number } | undefined;

  function stop(): void {
    run++;
    sources.forEach((source) => source.stop());
    sources = new Set();
    began = undefined;
    playing.value = false;
  }

  async function play({ pieces, channels, sampleRate }: EditedSound, from: number, to: number): Promise<void> {
    stop();
    song.stop();
    transport.stop();
    const mine = run;
    playing.value = true;
    try {
      await engine.resume();
      const { context, master } = engine;
      let time = 0;
      for (let at = from; at < to;) {
        const count = Math.min(to - at, CHUNK * sampleRate);
        const samples = await readPieces(pieces, channels, at, count, store.read);
        if (mine !== run) {
          return;
        }
        // shortcut: on a device at another rate each chunk is resampled on its own – hardly heard; `store.atRate` if it is
        const buffer = context.createBuffer(channels, count, sampleRate);
        samples.forEach((channel, c) => buffer.copyToChannel(channel, c));
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(master);
        // the disk was too slow: on from now, and the red line with it
        if (time < context.currentTime) {
          time = context.currentTime + 0.05;
          began = { at, time, rate: sampleRate, to };
        }
        source.start(time);
        sources.add(source);
        at += count;
        const last = at >= to;
        source.onended = () => {
          sources.delete(source);
          if (last && mine === run) {
            stop();
          }
        };
        time += count / sampleRate;
        const wait = time - context.currentTime - AHEAD;
        if (!last && wait > 0) {
          await new Promise((resolve) => setTimeout(resolve, wait * 1000));
        }
        if (mine !== run) {
          return;
        }
      }
    } catch (error) {
      if (mine === run) {
        stop();
      }
      throw error;
    }
  }

  return {
    playing,
    play,
    stop,
    /** The frame heard now; undefined while nothing plays. */
    position: (): number | undefined =>
      began && Math.min(began.to, Math.round(began.at + Math.max(0, engine.context.currentTime - began.time) * began.rate)),
  };
}
