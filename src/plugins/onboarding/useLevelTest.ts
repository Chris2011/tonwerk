import { tryOnScopeDispose, useRafFn } from '@vueuse/core';
import { shallowRef } from 'vue';
import { AppError, type Disposable, type ServiceMap } from '@/plugin-api';

/** Quieter than this counts as nothing (dBFS); the bar spans from here to full scale. */
const FLOOR_DB = -60;
/** Louder than this, something clearly reached the microphone – a strum, a word. */
const HEARD_DB = -40;
/** Share of the bar kept per frame when the sound stops: about half a second to fall back. */
const FALL = 0.92;

/**
 * "Strum a string – the bar moves": opens the microphone from a click, shows its level once per frame and
 * notes when something was heard. The microphone closes when the step goes away.
 */
export function useLevelTest(input: ServiceMap['input']) {
  const status = shallowRef<'idle' | 'starting' | 'listening'>('idle');
  /** 0 … 1 for the bar. */
  const level = shallowRef(0);
  const heard = shallowRef(false);
  const clipping = shallowRef(false);
  /** Why the microphone could not be opened; its text is `errors.<code>`. */
  const error = shallowRef<AppError>();
  let open: Disposable[] = [];
  let meter: ReturnType<ServiceMap['input']['createLevelMeter']> | undefined;

  const { pause, resume } = useRafFn(
    () => {
      const now = meter?.read();
      if (!now) {
        return;
      }
      const target = Math.min(1, Math.max(0, (now.db - FLOOR_DB) / -FLOOR_DB));
      // Rises at once, falls back gently, like a level meter: easier to read than a flickering bar.
      level.value = Math.max(target, level.value * FALL);
      heard.value ||= now.db > HEARD_DB;
      clipping.value = now.clipping;
    },
    { immediate: false },
  );

  async function start(): Promise<void> {
    status.value = 'starting';
    error.value = undefined;
    try {
      const mic = await input.input.acquire();
      meter = input.createLevelMeter(mic.source);
      open = [mic, meter];
      status.value = 'listening';
      resume();
    } catch (e) {
      status.value = 'idle';
      error.value = e instanceof AppError ? e : new AppError('input.failed', String(e), { detail: String(e) });
    }
  }

  function stop(): void {
    pause();
    open.forEach((d) => d.dispose());
    open = [];
    meter = undefined;
    level.value = 0;
  }
  tryOnScopeDispose(stop);

  return { status, level, heard, clipping, error, start, stop };
}
