import { tryOnScopeDispose, useTimeoutFn } from '@vueuse/core';
import { computed, shallowRef, watch } from 'vue';
import { AppError, persisted, type Disposable, type PluginContext, type ServiceMap } from '@/plugin-api';
import { playReferenceTone } from './referenceTone';
import { TunedStrings } from './tunedStrings';
import { tunerTarget, type Tuning, type TunerMode } from './tunerTarget';

type InputDevice = Awaited<ReturnType<ServiceMap['input']['input']['listDevices']>>[number];

export const A4_RANGE = { min: 415, max: 466 } as const;
/** Strings as a row of buttons, or as pegs on the instrument's headstock. */
export type TunerDisplay = 'buttons' | 'headstock';
/** Needle gauge, or strobe (pro mode). */
export type TunerMeter = 'needle' | 'strobe';
/** Estimates in the running line: about 2.7 s at ~23 estimates a second. */
export const TRACE_LENGTH = 64;
/** The room still rings a little after the reference tone ends. */
const REFERENCE_TAIL_S = 0.3;
/** "mix" or the 0-based input channel as text (select values are text). */
export type ChannelChoice = 'mix' | `${number}`;

const clampA4 = (hz: number) => Math.min(A4_RANGE.max, Math.max(A4_RANGE.min, hz));
/** Tuning id of an own tuning: `custom:<instrument>`, so the id alone says which instrument it belongs to. */
export const CUSTOM = 'custom:';
const toChannel = (choice: ChannelChoice) => (choice === 'mix' ? 'mix' : Number(choice));

/**
 * Tuner logic for one view: microphone → pitch analysis → smoothing → target string. Choices are kept in
 * the plugin storage; the microphone closes when the view goes away.
 */
export function useTuner(ctx: PluginContext) {
  const theory = ctx.services.get('theory');
  const audio = ctx.services.get('audio');
  const { input } = ctx.services.get('input');
  const analysis = ctx.services.get('analysis');
  const settings = ctx.services.get('settings');
  /** Recorded strings come from the `sounds` plugin; without it the tuner plucks its own. */
  const sounds = () => {
    try {
      return ctx.services.get('sounds');
    } catch {
      return null;
    }
  };
  const store = ctx.storage;

  const knownTuning = (id: string) =>
    !!theory.findTuning(id) || (id.startsWith(CUSTOM) && (theory.INSTRUMENTS as readonly string[]).includes(id.slice(CUSTOM.length)));
  const tuningId = persisted(store, 'tuning', 'guitar-standard', (t) => (knownTuning(t) ? t : 'guitar-standard'));
  /** Own tunings, one per instrument: MIDI notes per string. */
  const customTunings = persisted<Record<string, number[]>>(store, 'customTunings', {});
  const a4 = persisted(store, 'a4', 440, clampA4);
  const mode = persisted<TunerMode>(store, 'mode', 'auto', (m) => (m === 'manual' ? 'manual' : 'auto'));
  const showScale = persisted(store, 'showScale', true);
  const showTrace = persisted(store, 'showTrace', true);
  const display = persisted<TunerDisplay>(store, 'display', 'buttons', (d) => (d === 'headstock' ? 'headstock' : 'buttons'));
  const meter = persisted<TunerMeter>(store, 'meter', 'needle', (m) => (m === 'strobe' ? 'strobe' : 'needle'));
  /** Input device ('' = the browser's default) and channel; pro mode. */
  const deviceId = persisted(store, 'deviceId', '');
  const channel = persisted<ChannelChoice>(store, 'channel', 'mix');
  /** The stored tuning is in: choose an instrument only after that, or the stored one would win. */
  const ready = Promise.all([tuningId.loaded, customTunings.loaded]).then(() => undefined);

  const devices = shallowRef<InputDevice[]>([]);
  /** Channels of the open device; 2 until one is open, so input 2 of an interface can be chosen up front. */
  const channels = shallowRef(2);
  const trace = shallowRef<(number | null)[]>([]);
  const selectedString = shallowRef(0);
  const status = shallowRef<'idle' | 'starting' | 'listening'>('idle');
  const error = shallowRef<string>();
  const frequency = shallowRef<number | null>(null);
  /** Strings held in tune long enough, by index. */
  const tuned = shallowRef<number[]>([]);
  const progress = new TunedStrings();

  const pro = computed(() => settings.mode() === 'pro');
  /** Beginners always tune automatically; choosing the string by hand is a pro option. */
  const activeMode = computed<TunerMode>(() => (pro.value ? mode.value : 'auto'));
  const tuning = computed<Tuning>(() => {
    if (!tuningId.value.startsWith(CUSTOM)) {
      return theory.findTuning(tuningId.value) ?? theory.TUNINGS[0];
    }
    const standard = theory.tuningsOf(tuningId.value.slice(CUSTOM.length) as Tuning['instrument'])[0] ?? theory.TUNINGS[0];
    return { id: tuningId.value, instrument: standard.instrument, strings: customTunings.value[standard.instrument] ?? standard.strings };
  });
  /** The standard tuning of the chosen instrument: the starting point and range of an own tuning. */
  const standardStrings = computed(() => theory.tuningsOf(tuning.value.instrument)[0]?.strings ?? tuning.value.strings);
  /** Choosing an instrument picks its standard tuning. */
  const instrument = computed({
    get: () => tuning.value.instrument,
    set: (value) => (tuningId.value = theory.tuningsOf(value)[0]?.id ?? 'guitar-standard'),
  });
  const target = computed(() =>
    frequency.value === null ? null : tunerTarget(theory, frequency.value, tuning.value, activeMode.value, selectedString.value, a4.value),
  );
  const allTuned = computed(() => tuned.value.length === tuning.value.strings.length);

  // Other strings to tune to: forget which ones were tuned.
  watch(
    () => tuning.value.strings.join(),
    () => {
      progress.reset();
      tuned.value = [];
    },
  );
  watch(tuningId, () => (selectedString.value = 0));

  /** Sets the note of one string of the own tuning. */
  function setCustomString(index: number, midi: number): void {
    const strings = [...tuning.value.strings];
    strings[index] = midi;
    customTunings.value = { ...customTunings.value, [tuning.value.instrument]: strings };
  }

  // Device names appear once the microphone was allowed; the list follows plugged and unplugged devices.
  const refreshDevices = () =>
    input
      .listDevices()
      .then((list) => (devices.value = list))
      .catch(() => undefined);
  void refreshDevices();
  const devicesChanged = input.onDevicesChanged(() => void refreshDevices());

  let running: Disposable[] = [];
  let tracker: ReturnType<typeof analysis.createPitchTracker> | undefined;

  // The microphone hears the reference tone from the speaker too: while it sounds, the tuner does not measure.
  const referencePlaying = shallowRef(false);
  const referenceMs = shallowRef(0);
  const { start: endReferenceLater, stop: keepReference } = useTimeoutFn(() => (referencePlaying.value = false), referenceMs, {
    immediate: false,
  });

  /** Call from a click: browsers start audio and the microphone only after a user gesture. */
  async function start(): Promise<void> {
    if (status.value !== 'idle') {
      return;
    }
    status.value = 'starting';
    error.value = undefined;
    try {
      await audio.engine.resume();
      const mic = await input.acquire({ deviceId: deviceId.value || undefined, channel: toChannel(channel.value) });
      running.push(mic);
      channels.value = Math.max(2, mic.channels);
      tracker = analysis.createPitchTracker();
      running.push(
        await analysis.pitch.listen(mic.source, (estimate) => {
          if (referencePlaying.value) {
            return;
          }
          frequency.value = tracker!.push(estimate);
          trace.value = [...trace.value.slice(1 - TRACE_LENGTH), target.value?.cents ?? null];
          if (progress.update(target.value, performance.now())) {
            tuned.value = progress.list();
          }
        }),
      );
      status.value = 'listening';
      void refreshDevices();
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

  // Another device or channel while listening: listen again with the new one.
  watch([deviceId, channel], () => {
    if (status.value === 'listening') {
      stop();
      void start();
    }
  });

  function playString(index: number): void {
    selectedString.value = index;
    const midi = tuning.value.strings[index]!;
    // Pause the measurement right away and forget what was heard, so no trace of the reference stays.
    keepReference();
    referencePlaying.value = true;
    frequency.value = null;
    tracker?.reset();
    progress.interrupt();
    trace.value = [...trace.value.slice(1 - TRACE_LENGTH), null];
    void audio.engine
      .resume()
      .then(() => playReferenceTone(audio.engine, sounds(), midi, a4.value, tuning.value.instrument, index))
      .then((seconds) => {
        referenceMs.value = (seconds + REFERENCE_TAIL_S) * 1000;
        endReferenceLater();
      })
      .catch(() => (referencePlaying.value = false));
  }

  tryOnScopeDispose(() => {
    stop();
    devicesChanged.dispose();
  });

  return {
    ready,
    tuningId,
    tuning,
    standardStrings,
    instrument,
    a4,
    mode,
    activeMode,
    pro,
    showScale,
    showTrace,
    display,
    meter,
    deviceId,
    channel,
    devices,
    channels,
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
    referencePlaying,
    setCustomString,
  };
}
