import { tryOnScopeDispose } from '@vueuse/core';
import { shallowRef } from 'vue';
import { AppError, type Disposable, type ServiceMap } from '@/plugin-api';

/** The chord to play, as the analysis names it: E minor. */
export const GOAL = { root: 4, quality: 'minor' } as const;

interface Services {
  input: ServiceMap['input'];
  analysis: ServiceMap['analysis'];
  theory: ServiceMap['theory'];
}

/**
 * Listens for the first success: opens the microphone from a click and follows the chord analysis. `heard`
 * names the chord that sounds (so a wrong one gets an answer too), `success` flips once E minor holds.
 */
export function useChordListener({ input, analysis, theory }: Services) {
  const status = shallowRef<'idle' | 'starting' | 'listening'>('idle');
  const heard = shallowRef<string | null>(null);
  const success = shallowRef(false);
  const error = shallowRef<AppError>();
  let open: Disposable[] = [];
  /** Until when (performance.now) the microphone is ignored: the reference chord is sounding. */
  let mutedUntil = 0;

  async function start(): Promise<void> {
    status.value = 'starting';
    error.value = undefined;
    try {
      const mic = await input.input.acquire();
      open.push(mic);
      const tracker = analysis.createChordTracker();
      open.push(
        await analysis.chroma.listen(mic.source, (frame) => {
          if (performance.now() < mutedUntil) {
            tracker.push(null);
            return;
          }
          const chord = tracker.push(analysis.recognizeChord(frame.chroma));
          heard.value = chord ? theory.chordName(chord) : null;
          success.value ||= chord?.root === GOAL.root && chord.quality === GOAL.quality;
        }),
      );
      status.value = 'listening';
    } catch (e) {
      stop();
      error.value = e instanceof AppError ? e : new AppError('input.failed', String(e), { detail: String(e) });
    }
  }

  function stop(): void {
    open.forEach((d) => d.dispose());
    open = [];
    status.value = 'idle';
  }
  tryOnScopeDispose(stop);

  /** Listening on or off – a second click ends it. */
  const toggle = (): Promise<void> | void => (status.value === 'listening' ? stop() : start());
  /** The reference chord sounds for `seconds`: it must not count as played. */
  const mute = (seconds: number) => (mutedUntil = performance.now() + seconds * 1000);

  /** The on-screen keyboard counts too: E, G and B held together. */
  function pressed(midis: readonly number[]): void {
    const classes = new Set(midis.map((m) => m % 12));
    success.value ||= [4, 7, 11].every((pc) => classes.has(pc));
  }

  return { status, heard, success, error, start, stop, toggle, mute, pressed };
}
