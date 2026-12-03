import type { ServiceMap } from '@/plugin-api';

type Midi = Pick<ServiceMap['input']['midi'], 'connect' | 'onNote'>;
type PlayAdapter = Parameters<ServiceMap['playAlong']['registerAdapter']>[0];

/** The lanes keys play: a keyboard plays piano, organ and synth parts. */
export const KEY_LANES = ['piano', 'organ', 'synth'];

/**
 * How late the player hears the backing, ms: the output latency the browser reports (ADR-005) – keys themselves are
 * not late, so it is all that is taken off.
 */
export const heardLate = (context: Pick<AudioContext, 'outputLatency' | 'baseLatency'>) =>
  ((context.outputLatency || context.baseLatency || 0) as number) * 1000;

/** MIDI keyboard: every key pressed, chords note by note, on the page clock with the output latency taken off. */
export function midiAdapter(midi: Midi, latencyMs: () => number): PlayAdapter {
  return {
    id: 'play-keys.midi',
    title: 'play-keys.midi',
    lanes: KEY_LANES,
    async start(report) {
      await midi.connect();
      const listening = midi.onNote((event) => {
        if (event.type === 'on') {
          report({ kind: 'note', pitch: event.note, time: event.time - latencyMs() });
        }
      });
      return { stop: () => listening.dispose() };
    },
  };
}
