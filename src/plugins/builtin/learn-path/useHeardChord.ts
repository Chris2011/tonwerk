import { tryOnScopeDispose } from '@vueuse/core';
import { shallowRef } from 'vue';
import { AppError, type Disposable, type PluginContext } from '@/plugin-api';

/**
 * The chord that sounds, by microphone (started from a click): `heard` is its name ("G", "Em") or null, every new one
 * goes to `onChord`. While a reference chord sounds (`mute`) nothing is heard.
 */
export function useHeardChord(ctx: PluginContext, onChord: (chord: string) => void) {
  const status = shallowRef<'idle' | 'starting' | 'on'>('idle');
  const heard = shallowRef<string | null>(null);
  const error = shallowRef<AppError>();
  let open: Disposable[] = [];
  let mutedUntil = 0;

  function stop(): void {
    open.forEach((d) => d.dispose());
    open = [];
    heard.value = null;
    status.value = 'idle';
  }

  async function start(): Promise<void> {
    const analysis = ctx.services.get('analysis');
    const theory = ctx.services.get('theory');
    status.value = 'starting';
    error.value = undefined;
    try {
      await ctx.services.get('audio').engine.resume();
      const mic = await ctx.services.get('input').input.acquire();
      open.push(mic);
      const tracker = analysis.createChordTracker();
      open.push(
        await analysis.chroma.listen(mic.source, (frame) => {
          const muted = performance.now() < mutedUntil;
          const chord = tracker.push(muted ? null : analysis.recognizeChord(frame.chroma));
          const name = chord ? theory.chordName(chord) : null;
          if (name !== heard.value) {
            heard.value = name;
            if (name) {
              onChord(name);
            }
          }
        }),
      );
      status.value = 'on';
    } catch (e) {
      stop();
      error.value = e instanceof AppError ? e : new AppError('input.failed', String(e), { detail: String(e) });
    }
  }
  tryOnScopeDispose(stop);

  return {
    status,
    heard,
    error,
    toggle: (): Promise<void> | void => (status.value === 'on' ? stop() : start()),
    mute: (seconds: number) => (mutedUntil = performance.now() + seconds * 1000),
  };
}
