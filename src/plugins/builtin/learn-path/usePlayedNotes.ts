import { tryOnScopeDispose } from '@vueuse/core';
import { shallowRef } from 'vue';
import { AppError, type Disposable, type PluginContext } from '@/plugin-api';

/** A sung or played note counts once the pitch stays on it this many estimates in a row (~130 ms). */
export const STEADY = 3;

/** Turns a stream of heard notes (null = silence) into one event per note played. */
export class SteadyNotes {
  private last: number | null = null;
  private run = 0;
  private reported: number | null = null;

  constructor(private readonly needed = STEADY) {}

  /** The note to report now, or null. A note is reported again only after silence or after another reported note. */
  push(midi: number | null): number | null {
    this.run = midi !== null && midi === this.last ? this.run + 1 : 1;
    this.last = midi;
    if (midi === null) {
      this.reported = null;
      return null;
    }
    if (this.run < this.needed || this.reported === midi) {
      return null;
    }
    this.reported = midi;
    return midi;
  }
}

type Source = 'idle' | 'starting' | 'on';

/**
 * Notes the player plays, from wherever they come: the on-screen keyboard (passed in by the exercise), a MIDI
 * keyboard, or the microphone through the pitch analysis. Microphone and MIDI start from a click; once MIDI is
 * connected, later exercises listen to it by themselves.
 */
export function usePlayedNotes(ctx: PluginContext, onNote: (midi: number) => void) {
  const { input, midi } = ctx.services.get('input');
  const analysis = ctx.services.get('analysis');
  const theory = ctx.services.get('theory');
  const mic = shallowRef<Source>('idle');
  const midiState = shallowRef<Source>('idle');
  const error = shallowRef<AppError>();
  const open: Disposable[] = [];
  let micOpen: Disposable[] = [];
  /** Until when (performance.now) the microphone is ignored: a reference tone is sounding. */
  let mutedUntil = 0;

  const fail = (e: unknown) => (error.value = e instanceof AppError ? e : new AppError('input.failed', String(e), { detail: String(e) }));

  async function startMic(): Promise<void> {
    mic.value = 'starting';
    try {
      await ctx.services.get('audio').engine.resume();
      const handle = await input.acquire();
      micOpen.push(handle);
      const tracker = analysis.createPitchTracker();
      const steady = new SteadyNotes();
      micOpen.push(
        await analysis.pitch.listen(handle.source, (estimate) => {
          if (performance.now() < mutedUntil) {
            // The reference tone must not count as played: forget what was heard meanwhile.
            tracker.reset();
            steady.push(null);
            return;
          }
          const frequency = tracker.push(estimate);
          const played = steady.push(frequency === null ? null : theory.nearestNote(frequency).midi);
          if (played !== null) {
            onNote(played);
          }
        }),
      );
      mic.value = 'on';
    } catch (e) {
      stopMic();
      fail(e);
    }
  }

  function stopMic(): void {
    micOpen.forEach((d) => d.dispose());
    micOpen = [];
    mic.value = 'idle';
  }

  /** The microphone on or off – a second click ends listening. */
  const toggleMic = (): Promise<void> | void => (mic.value === 'on' ? stopMic() : startMic());

  /** A reference tone sounds for `seconds`: the microphone ignores it (MIDI and the screen keys do not). */
  const mute = (seconds: number) => (mutedUntil = performance.now() + seconds * 1000);

  async function startMidi(): Promise<void> {
    midiState.value = 'starting';
    try {
      await midi.connect();
      open.push(midi.onNote((event) => event.type === 'on' && onNote(event.note)));
      midiState.value = 'on';
    } catch (e) {
      midiState.value = 'idle';
      fail(e);
    }
  }

  tryOnScopeDispose(() => [...open, ...micOpen].forEach((d) => d.dispose()));
  // MIDI connected once (an earlier exercise): listen right away, no click needed for every exercise.
  if (midi.devices().length) {
    void startMidi();
  }
  return { mic, midi: midiState, midiSupported: midi.supported(), error, startMic, stopMic, toggleMic, mute, startMidi };
}
