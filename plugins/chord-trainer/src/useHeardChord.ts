import { tryOnScopeDispose } from '@vueuse/core';
import { shallowRef } from 'vue';
import { AppError, type Disposable, type PluginContext } from '@/plugin-api';

/**
 * The chord that sounds now, by microphone: the chord analysis (chroma against major and minor triads) through a
 * tracker – a chord counts once it wins a few analyses in a row, so strumming noise in between does not. `heard` is
 * its name ("G", "Em") or null; every change goes to `onChord`.
 */
export function useHeardChord(ctx: PluginContext, onChord: (chord: string | null) => void) {
  const status = shallowRef<'idle' | 'starting' | 'listening'>('idle');
  const heard = shallowRef<string | null>(null);
  const error = shallowRef<AppError>();
  let open: Disposable[] = [];

  async function start(): Promise<void> {
    const { input } = ctx.services.get('input');
    const analysis = ctx.services.get('analysis');
    const theory = ctx.services.get('theory');
    status.value = 'starting';
    error.value = undefined;
    try {
      const mic = await input.acquire();
      open.push(mic);
      const tracker = analysis.createChordTracker();
      open.push(
        await analysis.chroma.listen(mic.source, (frame) => {
          const chord = tracker.push(analysis.recognizeChord(frame.chroma));
          const name = chord ? theory.chordName(chord) : null;
          if (name !== heard.value) {
            heard.value = name;
            onChord(name);
          }
        }),
      );
      status.value = 'listening';
    } catch (caught) {
      stop();
      error.value = caught instanceof AppError ? caught : new AppError('input.failed', String(caught), { detail: String(caught) });
    }
  }

  function stop(): void {
    open.forEach((d) => d.dispose());
    open = [];
    heard.value = null;
    status.value = 'idle';
  }
  tryOnScopeDispose(stop);

  return { status, heard, error, start, stop };
}
