import { shallowReactive, type Component } from 'vue';
import type { Disposable } from '@/plugin-api';
import type { Difficulty, Played } from './engine/match';

/** A played event as an adapter reports it: on the page clock (`performance.now()`, ms), its delay taken off (ADR-005). */
export type PlayedInput = Played;

/** How high the player sings or plays right now, on the page clock (ms): a MIDI pitch with cents, or null (silence). */
export interface PitchPoint {
  time: number;
  pitch: number | null;
}

/** A running input: it reports what is played until it is stopped. */
export interface AdapterSession {
  stop(): void;
}

/**
 * An instrument adapter (`play-keys`, `play-guitar` …): turns an input – MIDI, the screen keyboard, the microphone –
 * into played events. Adapters are plugins of their own and register with the `playAlong` service.
 */
export interface PlayAdapter {
  id: string;
  /** i18n key of its name ("MIDI keyboard", "Microphone"). */
  title: string;
  /** The lanes it can play: instrument families (`piano`, `guitar`, `bass` …), `drums`, `voice`. */
  lanes: string[];
  /** At these difficulties a note counts in any octave: detection by ear is not sure of the octave (beginners). */
  anyOctaveOn?: Difficulty[];
  /** At these difficulties a hit counts on any drum – only its timing (detection by ear tells drums apart roughly). */
  anyDrumOn?: Difficulty[];
  /**
   * Starts listening (call from a click: it may ask for the microphone or MIDI). An adapter that hears pitch all the
   * time (the voice) may also `trace` it: the view draws it as a line.
   */
  start(report: (input: PlayedInput) => void, trace?: (point: PitchPoint) => void): Promise<AdapterSession>;
  /**
   * Controls the player plays on, shown by the play-along view while the adapter runs (a screen keyboard, drum pads);
   * the view passes the same `report` as to `start`, and `from` / `to`: the MIDI notes its falling notes show.
   */
  controls?: Component;
}

/** The adapters registered so far, in the order they came. */
export function createAdapters() {
  const list = shallowReactive<PlayAdapter[]>([]);
  return {
    list,
    register(adapter: PlayAdapter): Disposable {
      list.push(adapter);
      return {
        dispose: () => {
          const index = list.indexOf(adapter);
          if (index >= 0) {
            list.splice(index, 1);
          }
        },
      };
    },
    /** The adapters that can play a lane, e.g. every adapter for `piano`. */
    forLane: (lane: string) => list.filter((a) => a.lanes.includes(lane)),
  };
}
