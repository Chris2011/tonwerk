import { shallowRef, watch } from 'vue';
import { persisted, type Disposable, type PluginContext } from '@/plugin-api';
import { tapTempo } from './tapTempo';

export const BPM_RANGE = { min: 30, max: 250 } as const;
export const BEATS = [2, 3, 4, 6] as const;

/**
 * The metronome's state, shared by its page and its commands: tempo, beats per bar, running, the beat that
 * is sounding now, the click on or off (off = a silent, visual metronome). The click itself is the audio
 * service's metronome on the transport. The choices are kept in the plugin storage.
 */
export function createMetronomeController(ctx: PluginContext) {
  const { engine, transport, metronome } = ctx.services.get('audio');
  const bpm = shallowRef(100);
  const beatsPerBar = shallowRef<number>(4);
  const playing = shallowRef(false);
  /** Beat within the bar that sounds now, −1 while stopped. */
  const beat = shallowRef(-1);
  /** Click audible; off, only the lights and the pendulum keep time. */
  const sound = persisted(ctx.storage, 'sound', true);
  let taps: number[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const clamp = (value: number) => Math.min(BPM_RANGE.max, Math.max(BPM_RANGE.min, Math.round(value)));

  void Promise.all([ctx.storage.get('bpm', 100), ctx.storage.get('beatsPerBar', 4)]).then(([b, n]) => {
    bpm.value = clamp(b);
    beatsPerBar.value = (BEATS as readonly number[]).includes(n) ? n : 4;
    watch(bpm, (v) => void ctx.storage.set('bpm', v));
    watch(beatsPerBar, (v) => void ctx.storage.set('beatsPerBar', v));
  });

  watch(sound, (on) => {
    if (playing.value) {
      metronome.enabled = on;
    }
  });

  // The transport announces each beat ahead with its audio time: light it exactly when it sounds.
  const beats = transport.beat.on(({ time, inBar }) => {
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        if (playing.value) {
          beat.value = inBar;
        }
      },
      Math.max(0, (time - engine.context.currentTime) * 1000),
    );
    timers.add(timer);
  });

  // something else started to play and stopped it
  const stopped = transport.running.on((running) => {
    if (!running && playing.value) {
      stop();
    }
  });

  async function start(): Promise<void> {
    if (playing.value) {
      return;
    }
    await engine.resume();
    transport.beatsPerBar = beatsPerBar.value;
    transport.setBpm(bpm.value);
    metronome.enabled = sound.value;
    playing.value = true;
    transport.start(engine.context.currentTime + 0.05);
  }

  function stop(): void {
    transport.stop();
    metronome.enabled = false;
    playing.value = false;
    timers.forEach(clearTimeout);
    timers.clear();
    beat.value = -1;
  }

  function setBpm(value: number): void {
    bpm.value = clamp(value);
    if (playing.value) {
      transport.setBpm(bpm.value);
    }
  }

  function setBeatsPerBar(value: number): void {
    beatsPerBar.value = value;
    transport.beatsPerBar = value;
  }

  /** Tap along: from the second tap on the tempo follows the taps. */
  function tap(time = performance.now()): void {
    const result = tapTempo(taps, time);
    taps = result.taps;
    if (result.bpm) {
      setBpm(result.bpm);
    }
  }

  /** Beats since the start on the audio clock (fractional), 0 while stopped or before the first beat. */
  const position = (): number => (playing.value ? Math.max(0, transport.position) : 0);

  const disposable: Disposable = {
    dispose() {
      stop();
      beats.dispose();
      stopped.dispose();
    },
  };

  return {
    bpm,
    beatsPerBar,
    playing,
    beat,
    sound,
    position,
    start,
    stop,
    toggle: () => (playing.value ? stop() : start()),
    setBpm,
    setBeatsPerBar,
    tap,
    disposable,
  };
}

export type MetronomeController = ReturnType<typeof createMetronomeController>;
