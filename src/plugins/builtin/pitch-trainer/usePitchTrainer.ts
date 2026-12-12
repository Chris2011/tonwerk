import { tryOnScopeDispose } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { AppError, persisted, type Disposable, type PluginContext } from '@/plugin-api';
import { attempt, centsOff, makeTask, RANGES, ROUND, toleranceOf, type Attempt, type Level, type RangeId, type Task } from './trainer';

/** Each note played this long, and the room this long after (seconds): the microphone does not listen then. */
const NOTE_S = 0.8;
const TAIL_S = 0.35;

/** The trainer for one page: plays a task, listens, judges, counts a round. */
export function usePitchTrainer(ctx: PluginContext) {
  const audio = ctx.services.get('audio');
  const { input } = ctx.services.get('input');
  const analysis = ctx.services.get('analysis');
  const sounds = () => {
    try {
      return ctx.services.get('sounds');
    } catch {
      return undefined;
    }
  };

  const level = persisted<Level>(ctx.storage, 'level', 'note');
  const range = persisted<RangeId>(ctx.storage, 'range', 'instrument');
  const status = shallowRef<'idle' | 'starting' | 'playing' | 'listening' | 'done'>('idle');
  const error = shallowRef<string>();
  const task = shallowRef<Task>();
  /** Which target of the task is due. */
  const step = shallowRef(0);
  /** How far off the pitch is now (cents), or null. */
  const cents = shallowRef<number | null>(null);
  const held = shallowRef(0);
  /** Tasks of the round so far: hit or missed (and by how much). */
  const results = shallowRef<{ hit: boolean; off?: number }[]>([]);
  const hits = computed(() => results.value.filter((r) => r.hit).length);

  let running: Disposable[] = [];
  let tracker: ReturnType<typeof analysis.createPitchTracker> | undefined;
  let state: Attempt = { held: 0, tried: 0 };
  let lastTime: number | undefined;
  let deafUntil = 0;
  let began = 0;

  const target = computed(() => (task.value ? task.value.targets[step.value] : undefined));

  /** Plays what is to be heard; the microphone is deaf meanwhile. */
  async function hear(): Promise<void> {
    if (!task.value) {
      return;
    }
    status.value = 'playing';
    const ctxTime = audio.engine.context.currentTime + 0.05;
    task.value.hear.forEach((midi, i) => void sounds()?.play('piano', midi, { at: ctxTime + i * NOTE_S, duration: NOTE_S * 0.9 }));
    deafUntil = ctxTime + task.value.hear.length * NOTE_S + TAIL_S;
    state = { held: 0, tried: 0 };
    tracker?.reset();
    cents.value = null;
    window.setTimeout(
      () => status.value === 'playing' && (status.value = 'listening'),
      (deafUntil - audio.engine.context.currentTime) * 1000,
    );
  }

  function next(): void {
    if (results.value.length >= ROUND) {
      finish();
      return;
    }
    task.value = makeTask(level.value, RANGES[range.value]);
    step.value = 0;
    void hear();
  }

  function judged(hit: boolean, off?: number): void {
    if (hit && task.value && step.value < task.value.targets.length - 1) {
      // a phrase: on to its next note
      step.value++;
      state = { held: 0, tried: 0 };
      held.value = 0;
      return;
    }
    results.value = [...results.value, { hit, off }];
    held.value = 0;
    next();
  }

  /** Call from a click: audio and the microphone start only after a user gesture. */
  async function start(): Promise<void> {
    stop();
    status.value = 'starting';
    error.value = undefined;
    results.value = [];
    try {
      await audio.engine.resume();
      const mic = await input.acquire();
      running.push(mic);
      tracker = analysis.createPitchTracker();
      running.push(
        await analysis.pitch.listen(mic.source, (estimate) => {
          const dt = lastTime === undefined ? 0 : Math.max(0, estimate.time - lastTime);
          lastTime = estimate.time;
          if (status.value !== 'listening' || estimate.time < deafUntil || target.value === undefined) {
            return;
          }
          const frequency = tracker!.push(estimate);
          cents.value = frequency === null ? null : centsOff(frequency, target.value, task.value!.anyOctave);
          state = attempt(state, cents.value, dt, toleranceOf(level.value));
          held.value = state.held;
          if ('result' in state && state.result) {
            judged(state.result === 'hit', state.last);
          }
        }),
      );
      began = performance.now();
      next();
    } catch (e) {
      stop();
      error.value = e instanceof AppError ? ctx.i18n.t(`errors.${e.code}`, e.params) : String(e);
    }
  }

  function stop(): void {
    running.forEach((d) => d.dispose());
    running = [];
    lastTime = undefined;
    cents.value = null;
    if (status.value !== 'done') {
      status.value = 'idle';
    }
  }

  /** A round played: its time and hits count for the day's goal and the points. */
  function finish(): void {
    const seconds = (performance.now() - began) / 1000;
    stop();
    status.value = 'done';
    task.value = undefined;
    try {
      ctx.services.get('learnPath').practised(seconds, hits.value, range.value === 'instrument' ? undefined : 'learn-voice');
    } catch {
      // without the learning path there are no points – the round still counts here
    }
  }

  tryOnScopeDispose(stop);

  return {
    level,
    range,
    status,
    error,
    task,
    step,
    target,
    cents,
    held,
    results,
    hits,
    start,
    stop: () => {
      stop();
      task.value = undefined;
    },
    hear,
    skip: () => judged(false, cents.value ?? undefined),
  };
}
