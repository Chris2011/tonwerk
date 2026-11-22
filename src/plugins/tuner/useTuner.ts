import { tryOnScopeDispose } from '@vueuse/core';
import { computed, shallowRef, watch } from 'vue';
import { AppError, type Disposable, type PluginContext } from '@/plugin-api';
import { playReferenceTone } from './referenceTone';
import { TunedStrings } from './tunedStrings';
import { tunerTarget, type TunerMode } from './tunerTarget';

export const A4_RANGE = { min: 415, max: 466 } as const;
/** Strings as a row of buttons, or as pegs on the instrument's headstock. */
export type TunerDisplay = 'buttons' | 'headstock';
/** Estimates in the running line: about 2.7 s at ~23 estimates a second. */
export const TRACE_LENGTH = 64;
const DEFAULTS = {
  tuning: 'guitar-standard',
  a4: 440,
  mode: 'auto' as TunerMode,
  showScale: true,
  showTrace: true,
  display: 'buttons' as TunerDisplay,
};

/**
 * Tuner logic for one view: microphone → pitch analysis → smoothing → target string. Choices are kept in
 * the plugin storage; the microphone closes when the view goes away.
 */
export function useTuner(ctx: PluginContext) {
  const theory = ctx.services.get('theory');
  const audio = ctx.services.get('audio');
  const { input } = ctx.services.get('input');
  const analysis = ctx.services.get('analysis');

  const tuningId = shallowRef(DEFAULTS.tuning);
  const a4 = shallowRef(DEFAULTS.a4);
  const mode = shallowRef<TunerMode>(DEFAULTS.mode);
  const showScale = shallowRef(DEFAULTS.showScale);
  const showTrace = shallowRef(DEFAULTS.showTrace);
  const display = shallowRef<TunerDisplay>(DEFAULTS.display);
  const trace = shallowRef<(number | null)[]>([]);
  const selectedString = shallowRef(0);
  const status = shallowRef<'idle' | 'starting' | 'listening'>('idle');
  const error = shallowRef<string>();
  const frequency = shallowRef<number | null>(null);
  /** Strings held in tune long enough, by index. */
  const tuned = shallowRef<number[]>([]);
  const progress = new TunedStrings();

  const tuning = computed(() => theory.findTuning(tuningId.value) ?? theory.TUNINGS[0]);
  /** Choosing an instrument picks its standard tuning. */
  const instrument = computed({
    get: () => tuning.value.instrument,
    set: (value) => (tuningId.value = theory.tuningsOf(value)[0]?.id ?? DEFAULTS.tuning),
  });
  const target = computed(() =>
    frequency.value === null ? null : tunerTarget(theory, frequency.value, tuning.value, mode.value, selectedString.value, a4.value),
  );

  // Load the stored choices, then save every change.
  void Promise.all([
    ctx.storage.get('tuning', DEFAULTS.tuning),
    ctx.storage.get('a4', DEFAULTS.a4),
    ctx.storage.get('mode', DEFAULTS.mode),
    ctx.storage.get('showScale', DEFAULTS.showScale),
    ctx.storage.get('showTrace', DEFAULTS.showTrace),
    ctx.storage.get('display', DEFAULTS.display),
  ]).then(([t, a, m, s, tr, d]) => {
    tuningId.value = theory.findTuning(t) ? t : DEFAULTS.tuning;
    a4.value = Math.min(A4_RANGE.max, Math.max(A4_RANGE.min, a));
    mode.value = m === 'manual' ? 'manual' : 'auto';
    showScale.value = s !== false;
    showTrace.value = tr !== false;
    display.value = d === 'headstock' ? 'headstock' : 'buttons';
    watch(tuningId, (v) => void ctx.storage.set('tuning', v));
    watch(a4, (v) => void ctx.storage.set('a4', v));
    watch(mode, (v) => void ctx.storage.set('mode', v));
    watch(showScale, (v) => void ctx.storage.set('showScale', v));
    watch(showTrace, (v) => void ctx.storage.set('showTrace', v));
    watch(display, (v) => void ctx.storage.set('display', v));
  });
  const allTuned = computed(() => tuned.value.length === tuning.value.strings.length);
  watch(tuningId, () => {
    selectedString.value = 0;
    progress.reset();
    tuned.value = [];
  });

  let running: Disposable[] = [];

  /** Call from a click: browsers start audio and the microphone only after a user gesture. */
  async function start(): Promise<void> {
    if (status.value !== 'idle') {
      return;
    }
    status.value = 'starting';
    error.value = undefined;
    try {
      await audio.engine.resume();
      const mic = await input.acquire();
      running.push(mic);
      const tracker = analysis.createPitchTracker();
      running.push(
        await analysis.pitch.listen(mic.source, (estimate) => {
          frequency.value = tracker.push(estimate);
          trace.value = [...trace.value.slice(1 - TRACE_LENGTH), target.value?.cents ?? null];
          if (progress.update(target.value, performance.now())) {
            tuned.value = progress.list();
          }
        }),
      );
      status.value = 'listening';
    } catch (e) {
      stop();
      error.value = e instanceof AppError ? ctx.i18n.t(`errors.${e.code}`, e.params) : ctx.i18n.t('tuner.error', { detail: String(e) });
    }
  }

  function stop(): void {
    running.forEach((d) => d.dispose());
    running = [];
    frequency.value = null;
    trace.value = [];
    status.value = 'idle';
  }

  function playString(index: number): void {
    selectedString.value = index;
    void audio.engine.resume().then(() => playReferenceTone(audio.engine, theory.midiToFrequency(tuning.value.strings[index]!, a4.value)));
  }

  tryOnScopeDispose(stop);

  return {
    tuningId,
    tuning,
    instrument,
    a4,
    mode,
    showScale,
    showTrace,
    display,
    trace,
    selectedString,
    status,
    error,
    frequency,
    target,
    tuned,
    allTuned,
    start,
    stop,
    playString,
  };
}
